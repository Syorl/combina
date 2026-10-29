export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: 'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN';
}

export interface EstadoForm {
  erro?: string;
  mensagem?: string;
  campos?: Record<string, string>;
}
