using System.Text.RegularExpressions;

namespace Desafio.Api.Dominio;

public enum StatusBeneficiario
{
    ATIVO,
    INATIVO
}

public partial class Beneficiario
{
    private Beneficiario()
    {
    }

    public Beneficiario(string? nomeCompleto, string? cpf, DateOnly dataNascimento, Guid planoId)
        : this(Guid.NewGuid(), nomeCompleto, cpf, dataNascimento, planoId)
    {
    }

    public Beneficiario(Guid id, string? nomeCompleto, string? cpf, DateOnly dataNascimento, Guid planoId)
    {
        Id = id;
        DefinirDadosCadastrais(nomeCompleto, dataNascimento, planoId);
        DefinirCpf(cpf);
        Status = StatusBeneficiario.ATIVO;
        DataCadastro = DateTime.UtcNow;
    }

    public Guid Id { get; private set; }

    public string NomeCompleto { get; private set; } = null!;

    public string Cpf { get; private set; } = null!;

    public DateOnly DataNascimento { get; private set; }

    public StatusBeneficiario Status { get; private set; }

    public Guid PlanoId { get; private set; }

    public Plano? Plano { get; private set; }

    public DateTime DataCadastro { get; private set; }

    public DateTime? ExcluidoEm { get; private set; }

    public void Atualizar(string? nomeCompleto, DateOnly dataNascimento, Guid planoId, StatusBeneficiario status)
    {
        DefinirDadosCadastrais(nomeCompleto, dataNascimento, planoId);
        Status = status;
    }

    public void AlterarStatus(StatusBeneficiario status) => Status = status;

    public void Excluir() => ExcluidoEm = DateTime.UtcNow;

    private void DefinirDadosCadastrais(string? nomeCompleto, DateOnly dataNascimento, Guid planoId)
    {
        nomeCompleto = nomeCompleto?.Trim() ?? string.Empty;

        var detalhes = new List<DetalheErro>();

        if (nomeCompleto.Length == 0)
        {
            detalhes.Add(new DetalheErro("nome_completo", "obrigatorio"));
        }
        else if (nomeCompleto.Length is < 3 or > 120)
        {
            detalhes.Add(new DetalheErro("nome_completo", "tamanho_invalido"));
        }

        if (dataNascimento >= DateOnly.FromDateTime(DateTime.UtcNow.Date))
        {
            detalhes.Add(new DetalheErro("data_nascimento", "deve_ser_passada"));
        }

        if (planoId == Guid.Empty)
        {
            detalhes.Add(new DetalheErro("plano_id", "obrigatorio"));
        }

        if (detalhes.Count > 0)
        {
            throw new ValidacaoException("Dados do beneficiário inválidos", detalhes);
        }

        NomeCompleto = nomeCompleto;
        DataNascimento = dataNascimento;
        PlanoId = planoId;
    }

    private void DefinirCpf(string? cpf)
    {
        cpf = cpf?.Trim() ?? string.Empty;

        var detalhes = new List<DetalheErro>();

        if (cpf.Length == 0)
        {
            detalhes.Add(new DetalheErro("cpf", "obrigatorio"));
        }
        else if (!FormatoDoCpf().IsMatch(cpf) || !CpfEhValido(cpf))
        {
            detalhes.Add(new DetalheErro("cpf", "formato_invalido"));
        }

        if (detalhes.Count > 0)
        {
            throw new ValidacaoException("Dados do beneficiário inválidos", detalhes);
        }

        Cpf = cpf;
    }

    private static bool CpfEhValido(string cpf)
    {
        if (cpf.Distinct().Count() == 1)
        {
            return false;
        }

        var digitos = cpf.Select(c => c - '0').ToArray();

        var primeiro = CalcularDigitoVerificador(digitos, 9, 10);
        var segundo = CalcularDigitoVerificador(digitos, 10, 11);

        return digitos[9] == primeiro && digitos[10] == segundo;
    }

    private static int CalcularDigitoVerificador(IReadOnlyList<int> digitos, int quantidade, int pesoInicial)
    {
        var soma = 0;

        for (var i = 0; i < quantidade; i++)
        {
            soma += digitos[i] * (pesoInicial - i);
        }

        var resto = soma * 10 % 11;
        return resto == 10 ? 0 : resto;
    }

    [GeneratedRegex("^[0-9]{11}$")]
    private static partial Regex FormatoDoCpf();
}
