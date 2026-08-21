using System.Globalization;
using Desafio.Api.Api.Contratos;
using Desafio.Api.Dominio;
using Desafio.Api.Infraestrutura;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Desafio.Api.Aplicacao;

public class BeneficiarioServico(AppDbContext db)
{
  private const int TamanhoPadrao = 20;
  private const string CodigoViolacaoDeUnicidade = "23505";

  public async Task<BeneficiarioListagemResponse> ListarAsync(BeneficiarioListagemQuery query, CancellationToken cancellationToken)
  {
    var pagina = query.Pagina ?? 1;
    var tamanho = query.Tamanho ?? TamanhoPadrao;

    ValidarPaginacao(pagina, tamanho);

    var consulta = db.Beneficiarios
        .AsNoTracking()
        .AsQueryable();

    if (query.Status is not null)
    {
      consulta = consulta.Where(b => b.Status == query.Status.Value);
    }

    if (query.PlanoId is not null)
    {
      consulta = consulta.Where(b => b.PlanoId == query.PlanoId.Value);
    }

    var total = await consulta.CountAsync(cancellationToken);

    var dados = await consulta
        .OrderBy(b => b.Id)
        .Skip((pagina - 1) * tamanho)
        .Take(tamanho)
        .ToListAsync(cancellationToken);

    return new BeneficiarioListagemResponse(
        dados.Select(BeneficiarioResponse.De).ToList(),
        pagina,
        tamanho,
        total);
  }

  public async Task<Beneficiario> ObterAsync(Guid id, CancellationToken cancellationToken)
  {
    return await db.Beneficiarios
               .FirstOrDefaultAsync(b => b.Id == id, cancellationToken)
           ?? throw new NaoEncontradoException("Beneficiário não encontrado");
  }

  public async Task<Beneficiario> CriarAsync(BeneficiarioCriarDados dados, CancellationToken cancellationToken)
  {
    var dataNascimento = ParseDataNascimento(dados.DataNascimento);
    var planoId = dados.PlanoId ?? Guid.Empty;

    await GarantirPlanoExisteAsync(planoId, cancellationToken);

    var beneficiario = new Beneficiario(
        dados.NomeCompleto,
        dados.Cpf,
        dataNascimento,
        planoId);

    db.Beneficiarios.Add(beneficiario);
    await SalvarAsync(cancellationToken);

    return beneficiario;
  }

  public async Task<Beneficiario> AtualizarAsync(Guid id, BeneficiarioAtualizarDados dados, CancellationToken cancellationToken)
  {
    var beneficiario = await ObterAsync(id, cancellationToken);
    var dataNascimento = ParseDataNascimento(dados.DataNascimento);
    var planoId = dados.PlanoId ?? Guid.Empty;
    var status = ParseStatusObrigatorio(dados.Status);

    await GarantirPlanoExisteAsync(planoId, cancellationToken);

    if (beneficiario.Status == StatusBeneficiario.INATIVO)
    {
      var alterouNome = !string.Equals(
          beneficiario.NomeCompleto,
          (dados.NomeCompleto ?? string.Empty).Trim(),
          StringComparison.Ordinal);
      var alterouData = beneficiario.DataNascimento != dataNascimento;
      var alterouPlano = beneficiario.PlanoId != planoId;

      if (alterouNome || alterouData || alterouPlano)
      {
        throw new ConflitoException(
            "Beneficiário inativo não pode ter dados cadastrais alterados",
            [new DetalheErro("status", "inativo_bloqueado")]);
      }
    }

    beneficiario.Atualizar(dados.NomeCompleto, dataNascimento, planoId, status);
    await SalvarAsync(cancellationToken);

    return beneficiario;
  }

  public async Task ExcluirAsync(Guid id, CancellationToken cancellationToken)
  {
    var beneficiario = await ObterAsync(id, cancellationToken);

    beneficiario.Excluir();
    await SalvarAsync(cancellationToken);
  }

  private static void ValidarPaginacao(int pagina, int tamanho)
  {
    var detalhes = new List<DetalheErro>();

    if (pagina < 1)
    {
      detalhes.Add(new DetalheErro("pagina", "intervalo_invalido"));
    }

    if (tamanho is < 1 or > 100)
    {
      detalhes.Add(new DetalheErro("tamanho", "intervalo_invalido"));
    }

    if (detalhes.Count > 0)
    {
      throw new ValidacaoException("Parâmetros de paginação inválidos", detalhes);
    }
  }

  private async Task GarantirPlanoExisteAsync(Guid planoId, CancellationToken cancellationToken)
  {
    var existe = await db.Planos
        .AsNoTracking()
        .AnyAsync(p => p.Id == planoId, cancellationToken);

    if (!existe)
    {
      throw new NaoProcessavelException(
          "Plano informado não existe",
          [new DetalheErro("plano_id", "inexistente")]);
    }
  }

  private async Task SalvarAsync(CancellationToken cancellationToken)
  {
    try
    {
      await db.SaveChangesAsync(cancellationToken);
    }
    catch (DbUpdateException excecao) when (EhViolacaoDeUnicidade(excecao))
    {
      throw new ConflitoException(
          "Já existe beneficiário cadastrado com esse CPF",
          [new DetalheErro("cpf", "duplicado")]);
    }
  }

  private static bool EhViolacaoDeUnicidade(DbUpdateException excecao) =>
      excecao.InnerException is PostgresException postgres &&
      postgres.SqlState == CodigoViolacaoDeUnicidade;

  private static DateOnly ParseDataNascimento(string? dataNascimento)
  {
    if (string.IsNullOrWhiteSpace(dataNascimento))
    {
      throw new ValidacaoException(
          "Dados do beneficiário inválidos",
          [new DetalheErro("data_nascimento", "obrigatorio")]);
    }

    if (!DateOnly.TryParseExact(
            dataNascimento,
            "yyyy-MM-dd",
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out var data))
    {
      throw new ValidacaoException(
          "Dados do beneficiário inválidos",
          [new DetalheErro("data_nascimento", "formato_invalido")]);
    }

    return data;
  }

  public static StatusBeneficiario? ParseStatusOpcional(string? status)
  {
    if (string.IsNullOrWhiteSpace(status))
    {
      return null;
    }

    if (Enum.TryParse<StatusBeneficiario>(status, true, out var statusConvertido))
    {
      return statusConvertido;
    }

    throw new ValidacaoException(
        "Parâmetros de listagem inválidos",
        [new DetalheErro("status", "valor_invalido")]);
  }

  private static StatusBeneficiario ParseStatusObrigatorio(string? status)
  {
    if (string.IsNullOrWhiteSpace(status))
    {
      throw new ValidacaoException(
          "Dados do beneficiário inválidos",
          [new DetalheErro("status", "obrigatorio")]);
    }

    if (Enum.TryParse<StatusBeneficiario>(status, true, out var statusConvertido))
    {
      return statusConvertido;
    }

    throw new ValidacaoException(
        "Dados do beneficiário inválidos",
        [new DetalheErro("status", "valor_invalido")]);
  }
}

public sealed record BeneficiarioCriarDados(
    string? NomeCompleto,
    string? Cpf,
    string? DataNascimento,
    Guid? PlanoId);

public sealed record BeneficiarioAtualizarDados(
    string? NomeCompleto,
    string? DataNascimento,
    Guid? PlanoId,
    string? Status);

public sealed record BeneficiarioListagemQuery(
    int? Pagina,
    int? Tamanho,
    StatusBeneficiario? Status,
    Guid? PlanoId);
