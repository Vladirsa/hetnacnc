import { TS } from "@/i18n/TS"
import isEmpty from 'lodash/isEmpty';

import { LoginForm } from '@/components/molecules/LoginForm/LoginForm'
import { ParcelAccordion } from '@/components/molecules/ParcelAccordion/ParcelAccordion'
import { UserNavigation } from '@/components/molecules/UserNavigation/UserNavigation'
import { OrdersPagination } from '@/components/organisms/OrdersPagination/OrdersPagination'
import { retrieveCustomer } from '@/lib/data/customer';
import { EMPRESA, ligaWhatsApp } from '@/lib/hetna/empresa';
import { listOrders } from '@/lib/data/orders';

const LIMIT = 10;

export default async function UserPage({
  searchParams
}: {
  searchParams: Promise<{ page: string }>;
}) {
  const user = await retrieveCustomer();

  // Sin sesión: se explica por qué pide entrar (prueba 2 con 20 celulares, dic
  // 2026: "Rastrear mi pedido" llevaba directo a un login sin decir nada) y qué
  // hacer si se compró como invitado.
  if (!user)
    return (
      <>
        <div className="mx-auto mt-6 max-w-[520px] rounded-[12px] border border-[#E7E4DC] bg-[#FAF9F6] px-4 py-3 text-[14px] text-[#40403A]" data-testid="aviso-cuenta-pedidos">
          <p className="m-0 font-semibold text-[#142033]"><TS>Para ver y rastrear tus pedidos, entra a tu cuenta.</TS></p>
          <p className="m-0 mt-1">
            <TS>¿Compraste sin cuenta? Escríbenos por WhatsApp con tu número de pedido y te decimos cómo va:</TS>{" "}
            <a href={ligaWhatsApp("Hola HETNA CNC, quiero saber cómo va mi pedido número ")} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#137A3D] underline">
              {EMPRESA.whatsappVisible}
            </a>
          </p>
        </div>
        <LoginForm />
      </>
    );

  const orders = await listOrders();

  const { page } = await searchParams;

  const pages = Math.ceil(orders.length / LIMIT);
  const currentPage = +page || 1;
  const offset = (+currentPage - 1) * LIMIT;

  const orderGroupsGrouped = orders.reduce(
    (acc, order) => {
      const orderGroupId = (order as any).order_group.id;
      if (!acc[orderGroupId]) {
        acc[orderGroupId] = [];
      }
      acc[orderGroupId].push(order);
      return acc;
    },
    {} as Record<string, typeof orders>
  );

  const orderGroups = Object.entries(orderGroupsGrouped).map(([orderGroupId, orders]) => {
    const firstOrder = orders[0];
    const orderGroup = (firstOrder as any).order_group;

    return {
      id: orderGroupId,
      orders: orders,
      created_at: orderGroup.created_at,
      display_id: orderGroup.display_id,
      total: orders.reduce((sum, order) => sum + order.total, 0),
      currency_code: firstOrder.currency_code
    };
  });

  const processedOrders = orderGroups.slice(offset, offset + LIMIT);

  return (
    <main
      className="container"
      data-testid="orders-page"
    >
      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-4 md:gap-8">
        <UserNavigation />
        <div
          className="space-y-8 md:col-span-3"
          data-testid="orders-container"
        >
          <div>
            <h1 className="m-0 text-[26px] font-extrabold text-[#142033]"><TS>Mis compras</TS></h1>
            <p className="m-0 mt-1 text-[14.5px] text-[#6B6A63]">
              <TS>Rastrea tus pedidos, revisa su estado y pide factura desde el detalle de cada compra.</TS>
            </p>
          </div>
          {isEmpty(orders) ? (
            <div
              className="text-center"
              data-testid="orders-empty-state"
            >
              <h3
                className="text-[20px] font-bold text-[#142033]"
                data-testid="no-orders-heading"
              >
                <TS>Aún no tienes pedidos</TS>
              </h3>
              <p
                className="mt-2 text-lg text-secondary"
                data-testid="no-orders-description"
              >
                <TS>Cuando compres algo en HETNA, aquí vas a ver su estado, rastreo y factura.</TS>
              </p>
            </div>
          ) : (
            <>
              <div
                className="w-full max-w-full"
                data-testid="orders-list"
              >
                {processedOrders.map(orderGroup => (
                  <ParcelAccordion
                    key={orderGroup.id}
                    orderId={orderGroup.id}
                    orderDisplayId={`#${orderGroup.display_id}`}
                    createdAt={orderGroup.created_at}
                    total={orderGroup.total}
                    orders={orderGroup.orders || []}
                    currency_code={orderGroup.currency_code}
                  />
                ))}
              </div>
              <OrdersPagination pages={pages} />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
