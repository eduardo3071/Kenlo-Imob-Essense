export type Cargo = "admin" | "gerente" | "corretor";

export type Profile = {
  id: string;
  nome: string;
  email: string | null;
  telefone: string | null;
  creci: string | null;
  cargo: Cargo;
  ativo: boolean;
  meta_mensal: number | null;
  created_at: string;
};

export type Contato = {
  id: string;
  nome: string;
  email: string | null;
  telefone: string | null;
  whatsapp: string | null;
  cpf_cnpj: string | null;
  data_nascimento: string | null;
  profissao: string | null;
  tipo: "lead" | "cliente" | "proprietario";
  origem: string | null;
  temperatura: "frio" | "morno" | "quente";
  interesse: "compra" | "locacao" | "ambos" | "venda_imovel";
  tipo_imovel_interesse: string | null;
  orcamento_min: number | null;
  orcamento_max: number | null;
  quartos_min: number | null;
  bairros_interesse: string | null;
  cidade: string | null;
  observacoes: string | null;
  corretor_id: string | null;
  imovel_interesse_id: string | null;
  created_at: string;
  updated_at: string;
};

export type Imovel = {
  id: string;
  codigo: string | null;
  origem: "manual" | "kenlo";
  titulo: string;
  tipo: string | null;
  finalidade: "venda" | "locacao" | "venda_locacao";
  status: "disponivel" | "reservado" | "vendido" | "alugado" | "inativo";
  valor_venda: number | null;
  valor_locacao: number | null;
  condominio: number | null;
  iptu: number | null;
  area_util: number | null;
  area_total: number | null;
  quartos: number | null;
  suites: number | null;
  banheiros: number | null;
  vagas: number | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
  latitude: number | null;
  longitude: number | null;
  descricao: string | null;
  caracteristicas: string[];
  fotos: string[];
  destaque: boolean;
  corretor_id: string | null;
  proprietario_id: string | null;
  observacoes_internas?: string | null;
  kenlo_id?: string | null;
  created_at: string;
  updated_at: string;
};

export type Etapa = {
  id: string;
  nome: string;
  ordem: number;
  cor: string;
  probabilidade: number;
};

export type Negocio = {
  id: string;
  titulo: string;
  contato_id: string | null;
  imovel_id: string | null;
  corretor_id: string | null;
  etapa_id: string | null;
  tipo: "venda" | "locacao";
  valor: number | null;
  status: "aberto" | "ganho" | "perdido";
  motivo_perda: string | null;
  previsao_fechamento: string | null;
  fechado_em: string | null;
  observacoes: string | null;
  created_at: string;
  updated_at: string;
};

export type Atividade = {
  id: string;
  tipo: "ligacao" | "visita" | "reuniao" | "email" | "whatsapp" | "tarefa";
  titulo: string;
  descricao: string | null;
  data_hora: string;
  duracao_min: number | null;
  concluida: boolean;
  contato_id: string | null;
  imovel_id: string | null;
  negocio_id: string | null;
  corretor_id: string | null;
  created_at: string;
};

export type Interacao = {
  id: string;
  contato_id: string | null;
  negocio_id: string | null;
  autor_id: string | null;
  tipo: string;
  texto: string;
  created_at: string;
};

export type Proposta = {
  id: string;
  negocio_id: string | null;
  imovel_id: string | null;
  contato_id: string | null;
  valor: number;
  forma_pagamento: string | null;
  condicoes: string | null;
  validade: string | null;
  status: "rascunho" | "enviada" | "contraproposta" | "aceita" | "recusada";
  created_by: string | null;
  created_at: string;
};

export type Contrato = {
  id: string;
  numero: string | null;
  tipo: "venda" | "locacao" | "administracao";
  negocio_id: string | null;
  imovel_id: string | null;
  cliente_id: string | null;
  proprietario_id: string | null;
  corretor_id: string | null;
  valor: number;
  comissao_percentual: number | null;
  valor_comissao: number | null;
  comissao_paga: boolean;
  data_assinatura: string | null;
  inicio_vigencia: string | null;
  fim_vigencia: string | null;
  dia_vencimento: number | null;
  indice_reajuste: string | null;
  status: "rascunho" | "assinado" | "vigente" | "encerrado" | "cancelado";
  observacoes: string | null;
  created_at: string;
};
