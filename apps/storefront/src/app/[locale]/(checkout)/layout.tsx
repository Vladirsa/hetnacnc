import { TS } from "@/i18n/TS"
import { traductor } from "@/i18n/servidor"
import { Button } from "@/components/atoms/Button/Button"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CollapseIcon } from "@/icons"
import Image from "@/lib/imagenes/Imagen"

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const t = await traductor()
  return (
    <>
      <header className="border-b-[3px] border-[#C2560A] bg-white">
        <div className="relative w-full py-2 lg:px-8 px-4">
          <div className="absolute top-3">
            <LocalizedClientLink href="/cart">
              <Button variant="tonal" className="flex min-h-[44px] min-w-[44px] items-center gap-2" aria-label={t("Regresar al carrito")}>
                <CollapseIcon className="rotate-90" />
                <span className="hidden lg:block"><TS>Volver al carrito</TS></span>
              </Button>
            </LocalizedClientLink>
          </div>
          <div className="flex items-center justify-center pl-4 lg:pl-0 w-full">
            <LocalizedClientLink href="/" className="text-2xl font-bold">
              <Image
                src="/logo-hetna.webp"
                unoptimized
                width={126}
                height={40}
                alt="HETNA CNC"
                priority
              />
            </LocalizedClientLink>
          </div>
        </div>
      </header>
      {children}
    </>
  )
}
