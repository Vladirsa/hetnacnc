import { ModuleProvider, Modules } from "@medusajs/framework/utils"

import TarjetaProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [TarjetaProviderService],
})
