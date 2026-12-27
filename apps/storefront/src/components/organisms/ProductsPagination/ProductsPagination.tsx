'use client';
import { Pagination } from '@/components/cells/Pagination/Pagination'
import { usePagination } from '@/hooks/usePagination';
import { enlacePagina } from '@/lib/helpers/enlace-pagina';
import { usePathname, useSearchParams } from 'next/navigation';

export const ProductsPagination = ({
  pages,
}: {
  pages: number;
}) => {
  const { currentPage, setPage } = usePagination();
  const ruta = usePathname();
  const params = useSearchParams();

  const setPageHandler = (page: number) => {
    setPage(`${page}`);
  };
  return (
    <div className='mt-6 flex justify-center'>
      <Pagination
        pages={pages}
        setPage={setPageHandler}
        currentPage={currentPage}
        enlace={(n) => enlacePagina(ruta, params, n)}
      />
    </div>
  );
};
