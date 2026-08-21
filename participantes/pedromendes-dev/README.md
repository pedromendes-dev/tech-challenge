# Entrega — pedromendes-dev

## 1. Resumo da entrega

Corrigi o módulo de Beneficiários e implementei consulta por id, atualização, exclusão lógica, paginação e filtros combináveis por status e plano. Também corrigi a validação de CPF, a validação de datas e a proteção contra alteração de beneficiário inativo. A unicidade do CPF é garantida por índice único no banco, inclusive para requisições concorrentes. No frontend, implementei a listagem, os filtros, a paginação e o formulário de cadastro e edição. Não ficaram funcionalidades da especificação deliberadamente de fora.

## 2. Decisões

### 2.1 Defeitos encontrados

**Beneficiários incompleto e sem isolamento de regra**

- **Onde:** `base/backend-dotnet/src/Desafio.Api/Controllers/BeneficiariosController.cs` e `Aplicacao/BeneficiarioServico.cs`
- **O que estava errado:** o controller não oferecia todos os endpoints e a regra de negócio estava incompleta.
- **Como corrigi:** criei contratos, serviço de aplicação e endpoints para o ciclo completo do beneficiário.
- **Impacto:** operações de consulta, alteração e exclusão não atendiam ao contrato HTTP.

**Validação de CPF insuficiente**

- **Onde:** `base/backend-dotnet/src/Desafio.Api/Dominio/Beneficiario.cs`
- **O que estava errado:** o código não validava dígitos verificadores nem sequências repetidas.
- **Como corrigi:** implementei a validação dos dois dígitos verificadores e rejeitei sequências repetidas.
- **Impacto:** CPFs inválidos poderiam ser cadastrados.

**Unicidade dependente apenas de consulta prévia**

- **Onde:** `base/backend-dotnet/src/Desafio.Api/Infraestrutura/AppDbContext.cs`
- **O que estava errado:** duas criações simultâneas poderiam passar pela mesma consulta.
- **Como corrigi:** adicionei índice único para CPF e converti a violação de unicidade em conflito HTTP.
- **Impacto:** poderiam existir CPFs duplicados em condições de concorrência.

### 2.2 Pontos não definidos pela especificação

**Ordenação da listagem**

- **Decisão:** ordenei por `DataCadastro` e depois por `Id`.
- **Motivo:** o segundo critério torna a paginação determinística quando os horários coincidem.

### 2.3 Inconsistências

A suíte pública inicialmente exercitava apenas parte do contrato de Beneficiários, enquanto a especificação exigia consulta por id, atualização, exclusão, filtros e paginação. Segui a especificação e mantive os testes existentes verdes, adicionando a cobertura das regras implementadas.

### 2.4 Decisões técnicas

- Mantive o domínio sem dependência de ASP.NET ou Entity Framework.
- Usei consultas assíncronas do EF Core e uma única consulta paginada para a listagem.
- Mantive o tratamento centralizado de exceções e logs estruturados já usados pelo projeto.
- Usei componentes standalone do Angular, seguindo o padrão existente.

### 2.5 O que ficou de fora

Nada previsto na especificação ficou de fora. A publicação no Docker Hub é feita como etapa de entrega das imagens, fora do código-fonte.

## 3. Uso de IA

**Nível de uso:** intenso.

### 3.1 Ferramentas

- GitHub Copilot: leitura do código, implementação, revisão local e diagnóstico de falhas.
- .NET CLI e xUnit: compilação e testes da API.
- Angular CLI: compilação do frontend.
- Docker Compose: validação da stack empacotada.

### 3.2 Os 3 prompts que mais influenciaram o resultado

**Prompt 1**

```text
Leia README.md e SPEC.md, entenda o módulo de Planos como referência e implemente o módulo de Beneficiários na API seguindo a especificação.
```

- **O que aceitei:** a separação entre domínio, serviço, contratos e controller.
- **O que descartei:** alterações fora do escopo do módulo.

**Prompt 2**

```text
Implemente no Angular a listagem de beneficiários com filtros combináveis, paginação e formulário de cadastro e edição, tratando os erros da API.
```

- **O que aceitei:** o uso de componentes standalone e o reaproveitamento do serviço de mensagens de erro.
- **O que descartei:** mudanças visuais sem relação com o contrato.

**Prompt 3**

```text
Rode dotnet test e npm run build, corrija as falhas reais e valide a entrega com verificar.sh.
```

- **O que aceitei:** a sequência de validação baseada em testes executáveis.
- **O que descartei:** considerar falhas causadas apenas pelo diretório incorreto do terminal como falhas do projeto.

### 3.3 O que fiz sem IA

Escolhi o identificador, as tags das imagens, a ordenação estável por data e UUID, o conteúdo da documentação da entrega e a decisão de manter a unicidade de CPF no banco.

### 3.4 O que ainda não domino

Ainda preciso revisar com mais profundidade alguns detalhes internos da geração de migrations do EF Core e da configuração de build do Angular para explicar cada arquivo gerado linha a linha.

## 4. Perguntas de compreensão

### 4.1 Concorrência

Duas requisições podem consultar o CPF ao mesmo tempo, mas não conseguem persistir duas linhas iguais. A garantia definitiva está no índice único `IX_Beneficiarios_Cpf`, configurado em `AppDbContext` e materializado pela migration `AjustesBeneficiarios`. Se a segunda gravação receber a violação PostgreSQL `23505`, o serviço a traduz para conflito HTTP `409`. Assim, a consulta prévia melhora a mensagem no caso comum, mas não é a garantia de concorrência.

### 4.2 Um defeito corrigido

O CPF era tratado como válido apenas por formato, o que permitia valores com dígitos verificadores incorretos e sequências repetidas. Em produção isso causaria registros que não correspondem a documentos válidos e dificultaria integrações posteriores. A correção está no domínio `Beneficiario`, que calcula os dois dígitos verificadores e rejeita sequências como `11111111111` antes da persistência.

### 4.3 O trecho mais complexo

O trecho mais complexo é a validação de CPF. Primeiro ele exige exatamente 11 caracteres numéricos e rejeita a sequência repetida. Depois calcula o primeiro dígito usando os nove dígitos iniciais, pesos de 10 a 2 e resto 11. Em seguida calcula o segundo com os dez primeiros dígitos, pesos de 11 a 2 e a mesma regra de resto. Por fim compara os dois dígitos calculados com os recebidos. Essa ordem evita aceitar CPFs apenas porque têm o tamanho correto.
