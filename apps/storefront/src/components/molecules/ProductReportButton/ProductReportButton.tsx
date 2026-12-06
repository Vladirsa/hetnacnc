'use client';

import dynamic from 'next/dynamic';
import { T } from "@/components/hetna/i18n/Idioma"
import { Button } from '@/components/atoms/Button/Button'
import { useState } from 'react';
import { Modal } from '../Modal/Modal';

// El formulario (con zod, ~26 KB) se baja sólo al abrir el reporte, no con cada ficha.
const ReportListingForm = dynamic(
  () => import('../ReportListingForm/ReportListingForm').then((m) => m.ReportListingForm),
  { ssr: false }
);

export const ProductReportButton = () => {
  const [openModal, setOpenModal] = useState(false);
  return (
    <>
      <Button
        className='label-md'
        variant='tonal'
        onClick={() => setOpenModal(true)}
      >
        <T>Reportar publicación</T>
      </Button>
      {openModal && (
        <Modal
          heading='Reportar publicación'
          onClose={() => setOpenModal(false)}
        >
          <ReportListingForm
            onClose={() => setOpenModal(false)}
          />
        </Modal>
      )}
    </>
  );
};
