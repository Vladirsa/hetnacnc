'use client';

import { T } from "@/components/hetna/i18n/Idioma"
import { useState } from 'react';

import { Button } from '@/components/atoms/Button/Button'
import { PriceFilter } from '@/components/cells/PriceFilter/PriceFilter'
import { OrdenDisponibilidad } from '@/components/cells/OrdenDisponibilidad/OrdenDisponibilidad'
import { ProductListingActiveFilters } from '@/components/organisms/ProductListingActiveFilters/ProductListingActiveFilters'
import useFilters from '@/hooks/useFilters';
import { CloseIcon } from '@/icons';
import { cn } from '@/lib/utils';

export const ProductSidebar = () => {
  const [filterModal, setFilterModal] = useState(false);
  const { clearAllFilters } = useFilters('');

  return (
    <aside
      className="relative w-full"
      data-testid="sidebar"
    >
      {/* En celular los filtros van en una hoja que se abre con este botón. Antes
          el panel quedaba invisible pero ocupando ~650 px arriba de la lista:
          la categoría parecía vacía (prueba 2 con 20 celulares, dic 2026). */}
      <button
        type="button"
        onClick={() => setFilterModal(true)}
        className="label-md flex w-full items-center justify-center gap-2 rounded-sm border px-4 py-3 uppercase md:hidden"
        aria-expanded={filterModal}
        data-testid="sidebar-open-button"
      >
        <T>Ordenar y filtrar</T>
      </button>
      <div
        className={cn(
          'bg-primary md:relative md:z-10 md:block md:h-full md:w-full',
          filterModal ? 'fixed inset-0 z-[85] flex flex-col' : 'hidden'
        )}
        role={filterModal ? 'dialog' : undefined}
        aria-modal={filterModal || undefined}
      >
        {filterModal && (
          <div className="md:hidden">
            <div
              className="mb-4 flex items-center justify-between border-y p-4"
              data-testid="sidebar-filter-header"
            >
              <h3 className="heading-md uppercase"><T>Filtros</T></h3>
              <button
                type="button"
                onClick={() => setFilterModal(false)}
                className="cursor-pointer"
                aria-label="Cerrar filtros"
                data-testid="sidebar-close-button"
              >
                <CloseIcon size={20} />
              </button>
            </div>
            <div className="mb-4 px-2 md:mb-0">
              <ProductListingActiveFilters />
            </div>
          </div>
        )}

        <div
          className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-24 md:h-full md:flex-none md:px-0 md:pb-0"
          data-testid="sidebar-filters"
        >
          <OrdenDisponibilidad />
          <PriceFilter />
        </div>
        <div
          className="absolute bottom-0 left-0 flex w-full items-center gap-2 border-y bg-primary px-4 py-4 md:hidden"
          data-testid="sidebar-actions"
        >
          <Button
            className="label-sm w-1/2 uppercase"
            variant="tonal"
            onClick={() => clearAllFilters()}
            data-testid="sidebar-clear-all-button"
          >
            <T>Limpiar todo</T>
          </Button>
          <Button
            className="label-sm w-1/2 uppercase"
            onClick={() => setFilterModal(false)}
            data-testid="sidebar-view-listings-button"
          >
            <T>Ver resultados</T>
          </Button>
        </div>
      </div>
    </aside>
  );
};
