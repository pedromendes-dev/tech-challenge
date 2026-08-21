export type StatusBeneficiario = 'ATIVO' | 'INATIVO';

export interface Beneficiario {
  id: string;
  nome_completo: string;
  cpf: string;
  data_nascimento: string;
  status: StatusBeneficiario;
  plano_id: string;
  data_cadastro: string;
}

export interface BeneficiariosPaginados {
  dados: Beneficiario[];
  pagina: number;
  tamanho: number;
  total: number;
}

export interface BeneficiariosFiltro {
  pagina?: number;
  tamanho?: number;
  status?: StatusBeneficiario;
  plano_id?: string;
}

export interface BeneficiarioCriacao {
  nome_completo: string;
  cpf: string;
  data_nascimento: string;
  plano_id: string;
}

export interface BeneficiarioAtualizacao {
  nome_completo: string;
  data_nascimento: string;
  plano_id: string;
  status: StatusBeneficiario;
}
