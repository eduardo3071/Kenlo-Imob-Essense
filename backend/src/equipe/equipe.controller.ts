import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { BadRequestException, Body, Controller, Param, Patch, Post } from "@nestjs/common";
import { falhou } from "../comum/erro";
import { type Sessao, SessaoAtual, SoAdmin } from "../comum/sessao";
import { SupabaseService } from "../comum/supabase.service";
import { type Corpo, marcado, parseNumero, texto } from "../comum/util";

const CARGOS = ["admin", "gerente", "corretor"];

@SoAdmin()
@ApiTags("Equipe (admin)")
@ApiBearerAuth()
@Controller("equipe")
export class EquipeController {
  constructor(private readonly supabase: SupabaseService) {}

  /** Cria o acesso de um corretor (já liberado) com senha provisória. */
  @Post()
  async criar(@Body() f: Corpo) {
    const admin = this.supabase.admin();
    const email = String(f.email ?? "").trim().toLowerCase();
    const senha = String(f.senha ?? "");
    if (!email) throw new BadRequestException("Informe o e-mail.");
    if (senha.length < 8) throw new BadRequestException("A senha provisória precisa ter ao menos 8 caracteres.");
    const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome: texto(f.nome) } });
    if (error) throw new BadRequestException(error.message.includes("already") ? "Já existe um usuário com este e-mail." : error.message);
    const cargo = texto(f.cargo) ?? "corretor";
    await admin
      .from("profiles")
      .update({ nome: texto(f.nome) ?? email, telefone: texto(f.telefone), creci: texto(f.creci), cargo: CARGOS.includes(cargo) ? cargo : "corretor", ativo: true })
      .eq("id", data.user.id);
    return { id: data.user.id, ok: `Usuário ${email} criado. Envie a senha provisória para a pessoa; ela pode trocá-la em Meu perfil.` };
  }

  @Patch(":id")
  async atualizar(@SessaoAtual() { db }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const cargo = texto(f.cargo) ?? "corretor";
    const { error } = await db
      .from("profiles")
      .update({ cargo: CARGOS.includes(cargo) ? cargo : "corretor", ativo: marcado(f.ativo), meta_mensal: parseNumero(f.meta_mensal) ?? 0, creci: texto(f.creci) })
      .eq("id", id);
    falhou(error);
    return { id };
  }

  @Post(":id/aprovar")
  async aprovar(@SessaoAtual() { db }: Sessao, @Param("id") id: string, @Body() f: Corpo) {
    const cargo = texto(f.cargo) ?? "corretor";
    const { error } = await db.from("profiles").update({ ativo: true, cargo: CARGOS.includes(cargo) ? cargo : "corretor" }).eq("id", id);
    falhou(error);
    return { id };
  }
}
