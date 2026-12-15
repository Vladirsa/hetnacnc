import { TS } from "@/i18n/TS"
import { Card } from "@/components/atoms/Card/Card"
import { retrieveCustomer } from "@/lib/data/customer"
import { getRegion } from "@/lib/data/regions"

export const OrderAddresses = async ({ singleOrder }: { singleOrder: any }) => {
  const user = await retrieveCustomer()
  const region = await getRegion(singleOrder.shipping_address.country_code)

  if (!user) return null

  return (
    <Card className="px-4 grid sm:grid-cols-2 gap-4">
      <div className="flex flex-col ">
        <h4 className="label-md text-primary"><TS>Dirección de envío</TS></h4>
        <p className="label-md text-secondary">
          <TS>{[singleOrder.shipping_address.first_name, singleOrder.shipping_address.last_name].filter((x) => x && x !== "null").join(" ")}</TS>
        </p>
        <p className="label-md text-secondary">
          <TS>{`${singleOrder.shipping_address.address_1}, ${
            singleOrder.shipping_address.postal_code
          } ${singleOrder.shipping_address.city}${
            singleOrder.shipping_address.province
              ? `, ${singleOrder.shipping_address.province}`
              : ""
          }${
            region
              ? `, ${region.name}`
              : `, ${singleOrder.shipping_address.country_code?.toUpperCase()}`
          }`}</TS>
        </p>
        <p className="label-md text-secondary">
          <TS>{`${user.email}, ${singleOrder.shipping_address.phone || user.phone}`}</TS>
        </p>
      </div>
      <div>
        <h4 className="label-md text-primary"><TS>Dirección de facturación</TS></h4>
        {singleOrder.billing_address.id === singleOrder.shipping_address.id ? (
          <p className="label-md text-secondary"><TS>Igual que la dirección de envío</TS></p>
        ) : (
          <>
            <p className="label-md text-secondary">
              <TS>{[singleOrder.billing_address.first_name, singleOrder.billing_address.last_name].filter((x) => x && x !== "null").join(" ")}</TS>
            </p>
            <p className="label-md text-secondary">
              <TS>{`${singleOrder.billing_address.address_1}, ${
                singleOrder.billing_address.postal_code
              } ${singleOrder.billing_address.city}${
                singleOrder.billing_address.province
                  ? `, ${singleOrder.billing_address.province}`
                  : ""
              }${
                region
                  ? `, ${region.name}`
                  : `, ${singleOrder.billing_address.country_code?.toUpperCase()}`
              }`}</TS>
            </p>
            <p className="label-md text-secondary">
              <TS>{`${user.email}, ${
                singleOrder.billing_address.phone || user.phone
              }`}</TS>
            </p>
          </>
        )}
      </div>
    </Card>
  )
}
