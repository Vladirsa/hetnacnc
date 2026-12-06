"use client"
import { T } from "@/components/hetna/i18n/Idioma"
import { Button } from "@/components/atoms/Button/Button"
import { Divider } from "@/components/atoms/Divider/Divider"
import { Modal } from "@/components/molecules/Modal/Modal"
import { ReportSellerForm } from "@/components/molecules/ReportSellerForm/ReportSellerForm"
import { DoneIcon } from "@/icons"
import { SingleProductSeller } from "@/types/product"
import { SellerDTO } from "@mercurjs/types"
import { format } from "date-fns"
import { useState } from "react"

export const SellerFooter = ({ seller }: { seller: SellerDTO }) => {
  const [openModal, setOpenModal] = useState(false)
  return (
    <div className="flex justify-between items-center flex-col lg:flex-row p-5">
      <div className="flex gap-2 lg:gap-4 items-center label-sm lg:label-md text-secondary mb-4 lg:mb-0 justify-between w-full lg:justify-start lg:w-auto">
        {/* Sin fecha válida no queda nada: ni el cuadrito suelto (ronda 3) */}
        {seller.created_at && Number.isFinite(new Date(seller.created_at).getTime()) && (
          <>
            <Divider square />
            <p><T>Miembro desde</T> {format(new Date(seller.created_at), "yyyy-MM-dd")}</p>
          </>
        )}
      </div>
      <Button
        variant="text"
        size="large"
        className="uppercase"
        onClick={() => setOpenModal(true)}
      >
        <T>Reportar vendedor</T>
      </Button>
      {openModal && (
        <Modal heading="Reportar vendedor" onClose={() => setOpenModal(false)}>
          <ReportSellerForm onClose={() => setOpenModal(false)} />
        </Modal>
      )}
    </div>
  )
}
