import { correosDeIdentidad, motivoRechazoInvitacion } from "../middlewares"

describe("aceptar invitación de taller", () => {
  it("rechaza una identidad con otro correo (toma de cuenta)", () => {
    expect(
      motivoRechazoInvitacion({ correoInvitado: "victima@x.mx", correosQuienLlama: ["atacante@y.mx"], actorId: "", miembroExistenteId: "mem_victima" })
    ).not.toBeNull()
  })
  it("rechaza a quien tiene el correo pero no es el miembro existente", () => {
    expect(
      motivoRechazoInvitacion({ correoInvitado: "victima@x.mx", correosQuienLlama: ["victima@x.mx"], actorId: "", miembroExistenteId: "mem_victima" })
    ).not.toBeNull()
  })
  it("acepta al miembro existente con su sesión", () => {
    expect(
      motivoRechazoInvitacion({ correoInvitado: "Victima@X.mx", correosQuienLlama: ["victima@x.mx"], actorId: "mem_victima", miembroExistenteId: "mem_victima" })
    ).toBeNull()
  })
  it("acepta una cuenta nueva con el correo invitado", () => {
    expect(motivoRechazoInvitacion({ correoInvitado: "nuevo@x.mx", correosQuienLlama: ["nuevo@x.mx"], actorId: "", miembroExistenteId: null })).toBeNull()
  })
  it("toma correos de emailpass y de proveedores sociales", () => {
    expect(
      correosDeIdentidad({ provider_identities: [{ entity_id: "A@x.mx" }, { entity_id: "google-sub-1", user_metadata: { email: "b@x.mx" } }] }).sort()
    ).toEqual(["a@x.mx", "b@x.mx"])
  })
})
