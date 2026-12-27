"use client"
import { PaginationButton } from "@/components/atoms/PaginationButton/PaginationButton"
import { CollapseIcon, MeatballsMenuIcon } from "@/icons"
import { botonesPagina } from "@/lib/helpers/enlace-pagina"

export const Pagination = ({
  pages,
  setPage,
  currentPage,
  enlace,
}: {
  pages: number
  setPage: (page: number) => void
  currentPage: number
  /** Dirección de cada página. Con ella los botones son enlaces que un buscador puede seguir. */
  enlace?: (page: number) => { href: string; rel?: string }
}) => {
  const ir = (n: number) => ({ onClick: () => setPage(n), ...enlace?.(n) })

  const renderPaginationButtons = () =>
    botonesPagina(currentPage, pages).map((b) =>
      b.tipo === "actual" ? (
        <PaginationButton
          key={`page-${b.n}`}
          isActive
          aria-label={`Página actual, ${b.n}`}
          data-testid={`pagination-button-current-${b.n}`}
        >
          {b.n}
        </PaginationButton>
      ) : (
        <PaginationButton
          key={`${b.tipo}-${b.n}`}
          aria-label={`Ir a la página ${b.n}`}
          {...ir(b.n)}
          data-testid={b.tipo === "salto" ? `pagination-ellipsis-${b.n < currentPage ? "left" : "right"}` : `pagination-button-${b.n}`}
        >
          {b.tipo === "salto" ? <MeatballsMenuIcon /> : b.n}
        </PaginationButton>
      )
    )

  return (
    <div className="flex flex-wrap items-center justify-center" data-testid="pagination">
      <PaginationButton
        disabled={Boolean(currentPage === 1)}
        {...ir(currentPage - 1)}
        className="border-none"
        aria-label="Página anterior"
        data-testid="pagination-previous"
      >
        <CollapseIcon size={20} className="rotate-90" />
      </PaginationButton>

      {renderPaginationButtons()}

      <PaginationButton
        disabled={Boolean(currentPage === pages)}
        {...ir(currentPage + 1)}
        className="border-none"
        aria-label="Página siguiente"
        data-testid="pagination-next"
      >
        <CollapseIcon size={20} className="-rotate-90" />
      </PaginationButton>
    </div>
  )
}
