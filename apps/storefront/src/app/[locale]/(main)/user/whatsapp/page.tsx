import { LoginForm } from "@/components/molecules/LoginForm/LoginForm"
import { UserNavigation } from "@/components/molecules/UserNavigation/UserNavigation"
import { ConversacionWhatsapp } from "@/components/hetna/cuenta/ConversacionWhatsapp"
import { WhatsappCuenta } from "@/components/hetna/cuenta/WhatsappCuenta"
import { retrieveCustomer } from "@/lib/data/customer"

export const metadata = { title: "Mi WhatsApp con HETNA", robots: { index: false } }

export default async function WhatsappPage() {
  const user = await retrieveCustomer()
  if (!user) return <LoginForm />
  return (
    <main className="container">
      <div className="grid grid-cols-1 md:grid-cols-4 mt-6 gap-5 md:gap-8">
        <UserNavigation />
        <div className="md:col-span-3 space-y-6">
          <WhatsappCuenta telefono={user.phone} />
          <ConversacionWhatsapp />
        </div>
      </div>
    </main>
  )
}
