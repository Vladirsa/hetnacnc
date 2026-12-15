"use client"
import { T } from "@/components/hetna/i18n/Idioma"
import { Button } from "@/components/atoms/Button/Button"
import { Card } from "@/components/atoms/Card/Card"
import { HttpTypes } from "@medusajs/types"
import { Modal } from "../Modal/Modal"
import { useState } from "react"
import { ProfileDetailsForm } from "../ProfileDetailsForm/ProfileDetailsForm"
import { Divider, Heading } from "@medusajs/ui"
import { PencilSquare } from "@medusajs/icons"

// Algunos registros viejos guardaron "null" o "undefined" como texto
const limpio = (v?: string | null) => {
  const t = String(v ?? "").trim()
  return t === "null" || t === "undefined" ? "" : t
}
const nombreVisible = (nombre?: string | null, apellidos?: string | null) =>
  [limpio(nombre), limpio(apellidos)].filter(Boolean).join(" ")

export const ProfileDetails = ({ user }: { user: HttpTypes.StoreCustomer }) => {
  const [showForm, setShowForm] = useState(false)

  return (
    <>
      <Card className="bg-secondary p-4 flex justify-between items-center" data-testid="profile-details-header">
        <Heading level="h2" className="heading-sm uppercase" data-testid="profile-details-heading">
          <T>Datos del perfil</T>
        </Heading>
        <Button
          variant="tonal"
          onClick={() => setShowForm(true)}
          className="uppercase flex items-center gap-2 font-semibold"
          data-testid="profile-edit-button"
        >
          <PencilSquare />
          <T>Editar datos</T>
        </Button>
      </Card>
      <Card className="p-0" data-testid="profile-details-info">
        <div className="p-4" data-testid="profile-name">
          <p className="label-md text-secondary" data-testid="profile-name-label"><T>Nombre</T></p>
          <p className="label-lg text-primary" data-testid="profile-name-value">
            {nombreVisible(user.first_name, user.last_name) || <span className="text-secondary"><T>Sin nombre: toca Editar datos</T></span>}
          </p>
        </div>
        <Divider />
        <div className="p-4" data-testid="profile-email">
          <p className="label-md text-secondary" data-testid="profile-email-label"><T>Correo electrónico</T></p>
          <p className="label-lg text-primary" data-testid="profile-email-value">{user.email}</p>
        </div>
        <Divider />
        <div className="p-4" data-testid="profile-phone">
          <p className="label-md text-secondary" data-testid="profile-phone-label"><T>Teléfono</T></p>
          <p className="label-lg text-primary" data-testid="profile-phone-value">{limpio(user.phone) || <span className="text-secondary"><T>Agrega tu teléfono para que los talleres te contacten</T></span>}</p>
        </div>
      </Card>
      {showForm && (
        <Modal
          heading="Editar datos del perfil"
          onClose={() => setShowForm(false)}
        >
          <ProfileDetailsForm
            handleClose={() => setShowForm(false)}
            defaultValues={{
              firstName: limpio(user.first_name),
              lastName: limpio(user.last_name),
              phone: limpio(user.phone),
              email: user.email || "",
            }}
          />
        </Modal>
      )}
    </>
  )
}
