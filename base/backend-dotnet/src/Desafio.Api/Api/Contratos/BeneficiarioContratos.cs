using Desafio.Api.Dominio;

namespace Desafio.Api.Api.Contratos;

public sealed record BeneficiarioCriarRequest(
    string? NomeCompleto,
    string? Cpf,
    string? DataNascimento,
    Guid? PlanoId);

public sealed record BeneficiarioAtualizarRequest(
    string? NomeCompleto,
    string? DataNascimento,
    Guid? PlanoId,
    string? Status,
    string? Cpf);

public sealed record BeneficiarioResponse(
    Guid Id,
    string NomeCompleto,
    string Cpf,
    DateOnly DataNascimento,
    StatusBeneficiario Status,
    Guid PlanoId,
    DateTime DataCadastro)
{
  public static BeneficiarioResponse De(Beneficiario beneficiario) =>
      new(
          beneficiario.Id,
          beneficiario.NomeCompleto,
          beneficiario.Cpf,
          beneficiario.DataNascimento,
          beneficiario.Status,
          beneficiario.PlanoId,
          beneficiario.DataCadastro);
}

public sealed record BeneficiarioListagemResponse(
    IReadOnlyList<BeneficiarioResponse> Dados,
    int Pagina,
    int Tamanho,
    int Total);
