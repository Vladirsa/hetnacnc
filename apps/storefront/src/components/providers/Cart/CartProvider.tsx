'use client';

import { usePathname } from 'next/navigation';
import { PropsWithChildren, useCallback, useEffect, useRef, useState } from 'react';

import {
  addToCart as apiAddToCart,
  deleteLineItem as apiDeleteLineItem,
  updateLineItem as apiUpdateLineItem,
  retrieveCart
} from '@/lib/data/cart';
import { mensajeAmable } from '@/lib/hetna/accion-vieja';
import { recargarSiEsVersionVieja } from '@/lib/hetna/recarga-version';
import { Cart, StoreCartLineItemOptimisticUpdate } from '@/types/cart';

import { CartContext } from './context';

interface CartProviderProps extends PropsWithChildren {
  cart: Cart | null;
}

export function CartProvider({ cart, children }: CartProviderProps) {
  const [cartState, setCartState] = useState(cart);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [isUpdatingItem, setIsUpdatingItem] = useState(false);
  const [isRemovingItem, setIsRemovingItem] = useState(false);

  // Sólo si el servidor manda un carrito (/cart, /checkout). Fuera de ahí el
  // layout manda null siempre, también al refrescarse tras una acción, y eso
  // no debe borrar el carrito que ya pidió el navegador.
  useEffect(() => {
    if (cart) setCartState(cart);
  }, [cart]);

  // El HTML ya no trae el carrito (salvo en /cart y /checkout): lo pide el
  // navegador si la cookie hetna_carrito dice que hay uno. Corre al cargar y en
  // cada cambio de página: así también lo encuentran los carritos anteriores a
  // la cookie, a los que el middleware se la pone en la primera navegación.
  //   - Sin bandera no se pide nada (no suma una llamada por visita) y, si
  //     quedaba un carrito en pantalla, se quita: el servidor borra la bandera
  //     al terminar la compra o cerrar sesión (removeCartId).
  //   - Si retrieveCart devuelve null NO se borra la bandera: también devuelve
  //     null cuando el API no contesta (p. ej. 10 s de un despliegue).
  const ruta = usePathname();
  const carritoActual = useRef(cartState);
  carritoActual.current = cartState;
  useEffect(() => {
    const hayCarrito = document.cookie.split('; ').some(c => c === 'hetna_carrito=1');
    if (!hayCarrito) {
      setCartState(prev => (prev ? null : prev));
      return;
    }
    if (carritoActual.current) return;
    retrieveCart()
      .then(c => {
        if (c) setCartState(c);
      })
      .catch(() => {});
  }, [ruta]);

  const refreshCart = useCallback(async () => {
    try {
      const cartData = await retrieveCart();
      setCartState(cartData);
      return cartData;
    } catch (error) {
      console.error('Error fetching cart:', error);
      return null;
    }
  }, []);

  // Carrito antes del cambio optimista de "Agregar": si el servidor rechaza y
  // tampoco se puede volver a leer el carrito, se regresa a éste. Antes el
  // contador se quedaba en 1 aunque no se hubiera agregado nada (ronda 4).
  const antesDeAgregar = useRef<Cart | null | undefined>(undefined);

  function handleAddToCart(newItem: StoreCartLineItemOptimisticUpdate, currency_code: string) {
    if (antesDeAgregar.current === undefined) antesDeAgregar.current = carritoActual.current;
    setCartState(prev => {
      const currentItems = prev?.items || [];
      const isNewItemInCart = currentItems.find(
        ({ variant_id }) => variant_id === newItem.variant_id
      );

      if (isNewItemInCart) {
        const updatedItems = currentItems.map(currentItem => {
          if (currentItem.variant_id !== newItem.variant_id) {
            return currentItem;
          }

          const newQuantity = currentItem.quantity + (newItem?.quantity || 0);
          return {
            ...currentItem,
            quantity: newQuantity,
            subtotal: newQuantity * (newItem?.subtotal || 0),
            total: newQuantity * (newItem?.total || 0),
            tax_total: newQuantity * (newItem?.tax_total || 0)
          };
        }) as StoreCartLineItemOptimisticUpdate[];

        const { item_subtotal, total, tax_total } = getItemsSummaryValues(updatedItems);

        return {
          ...prev,
          items: updatedItems,
          item_subtotal,
          total,
          tax_total,
          currency_code
        } as Cart;
      }

      const updatedItems = [...currentItems, newItem] as StoreCartLineItemOptimisticUpdate[];

      const { item_subtotal, total, tax_total } = getItemsSummaryValues(updatedItems);

      return {
        ...prev,
        items: updatedItems,
        item_subtotal,
        total,
        tax_total,
        currency_code
      } as Cart;
    });
  }

  const updateCartItem = async (lineId: string, quantity: number) => {
    if (!cartState?.items) return;

    setIsUpdatingItem(true);
    setIsUpdating(true);

    const optimisticCart = {
      ...cartState,
      items: cartState.items.map(item => (item.id === lineId ? { ...item, quantity } : item))
    };

    setCartState(optimisticCart);

    try {
      await apiUpdateLineItem({ lineId, quantity });
      await refreshCart();
    } catch (error) {
      // Se vuelve a traer el carrito para deshacer el cambio optimista, y se
      // relanza el error. Antes se tragaba aquí: el número de la cantidad se
      // regresaba solo y el cliente no veía ningún aviso, así que parecía que
      // el botón no servía. Quien llama necesita enterarse para avisar.
      await refreshCart();
      recargarSiEsVersionVieja(error);
      throw new Error(mensajeAmable(error, 'No se pudo actualizar tu carrito. Inténtalo de nuevo.'));
    } finally {
      setIsUpdatingItem(false);
      setIsUpdating(false);
    }
  };

  const addToCart = async ({
    offerId,
    quantity,
    countryCode,
    metadata
  }: {
    offerId: string;
    quantity: number;
    countryCode: string;
    metadata?: Record<string, unknown>;
  }) => {
    setIsAddingItem(true);
    setIsUpdating(true);

    try {
      await apiAddToCart({
        offerId,
        quantity,
        countryCode,
        metadata
      });
      // Se devuelve el carrito ya actualizado: "Comprar ahora" decide con él
      return await refreshCart();
    } catch (error) {
      console.error('Error adding product to cart:', error);
      const previo = antesDeAgregar.current;
      const fresco = await refreshCart();
      if (!fresco && previo !== undefined) setCartState(previo);
      // Página vieja tras un despliegue: recarga sola; nunca el texto técnico
      recargarSiEsVersionVieja(error);
      throw new Error(mensajeAmable(error, 'No se pudo agregar al carrito. Inténtalo de nuevo.'));
    } finally {
      antesDeAgregar.current = undefined;
      setIsAddingItem(false);
      setIsUpdating(false);
    }
  };

  const removeCartItem = async (lineId: string) => {
    if (!cartState?.items) return;

    setIsRemovingItem(true);
    setIsUpdating(true);

    const optimisticCart = {
      ...cartState,
      items: cartState.items.filter(item => item.id !== lineId)
    };

    setCartState(optimisticCart);

    try {
      await apiDeleteLineItem(lineId);
      await refreshCart();
    } catch (error) {
      // Igual que arriba: se deshace el cambio optimista y se relanza, para
      // que el producto no reaparezca en silencio.
      await refreshCart();
      recargarSiEsVersionVieja(error);
      throw new Error(mensajeAmable(error, 'No se pudo actualizar tu carrito. Inténtalo de nuevo.'));
    } finally {
      setIsRemovingItem(false);
      setIsUpdating(false);
    }
  };

  function getItemsSummaryValues(items: StoreCartLineItemOptimisticUpdate[]) {
    return items.reduce(
      (acc, item) => ({
        item_subtotal: (acc.item_subtotal || 0) + (item.subtotal || 0),
        total: (acc.total || 0) + (item.total || 0),
        tax_total: (acc.tax_total || 0) + (item.tax_total || 0)
      }),
      { item_subtotal: 0, total: 0, tax_total: 0 }
    );
  }

  return (
    <CartContext.Provider
      value={{
        cart: cartState,
        onAddToCart: handleAddToCart,
        addToCart,
        removeCartItem,
        updateCartItem,
        refreshCart,
        isUpdating,
        isAddingItem,
        isUpdatingItem,
        isRemovingItem
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
