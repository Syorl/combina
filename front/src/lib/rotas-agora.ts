/**
 * Rotas do Combina Agora (`/agora`, `/fornecedor/agora`, `/admin/agora`) chegam com f8-04, f8-05 e f9-04.
 * Até lá a pré-busca do Next para elas fica pendurada (404) e a página nunca fica ociosa; por isso os links
 * para o Agora não fazem pré-busca. Depois da integração dá para remover este desvio.
 */
export const prefetchAgora = (href: string): false | undefined => (/^\/(fornecedor\/|admin\/)?agora(\/|$|\?)/.test(href) ? false : undefined);
