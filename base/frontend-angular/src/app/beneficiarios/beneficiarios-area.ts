import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';

import { mensagemDeErro } from '../nucleo/api';
import { Plano } from '../planos/plano';
import { PlanoServico } from '../planos/plano-servico';
import {
  Beneficiario,
  BeneficiarioAtualizacao,
  BeneficiarioCriacao,
  BeneficiariosPaginados,
  StatusBeneficiario
} from './beneficiario';
import { BeneficiarioServico } from './beneficiario-servico';

@Component({
  selector: 'app-beneficiarios-area',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './beneficiarios-area.html',
  styleUrl: './beneficiarios-area.css'
})
export class BeneficiariosArea {
  private readonly destroyRef = inject(DestroyRef);
  private readonly beneficiarioServico = inject(BeneficiarioServico);
  private readonly planoServico = inject(PlanoServico);
  private readonly fb = inject(FormBuilder);

  protected readonly beneficiarios = signal<Beneficiario[]>([]);
  protected readonly planos = signal<Plano[]>([]);
  protected readonly carregando = signal(true);
  protected readonly carregandoPlanos = signal(true);
  protected readonly salvando = signal(false);
  protected readonly excluindoId = signal<string | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected readonly mensagem = signal<string | null>(null);

  protected readonly pagina = signal(1);
  protected readonly tamanho = signal(20);
  protected readonly total = signal(0);
  protected readonly statusFiltro = signal<'' | StatusBeneficiario>('');
  protected readonly planoFiltro = signal('');

  protected readonly editandoId = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    nome_completo: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
    cpf: [
      '',
      [Validators.required, Validators.pattern(/^\d{11}$/), this.validarCpf(), this.validarCpfRepetido()]
    ],
    data_nascimento: ['', [Validators.required, this.validarDataPassada()]],
    plano_id: ['', [Validators.required]],
    status: ['ATIVO' as StatusBeneficiario, [Validators.required]]
  });

  protected readonly totalPaginas = computed(() => {
    if (this.total() === 0) {
      return 1;
    }

    return Math.ceil(this.total() / this.tamanho());
  });

  protected readonly emEdicao = computed(() => this.editandoId() !== null);

  constructor() {
    this.carregarPlanos();
    this.carregarBeneficiarios();
  }

  protected carregarBeneficiarios(): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.beneficiarioServico
      .listar({
        pagina: this.pagina(),
        tamanho: this.tamanho(),
        status: this.statusFiltro() || undefined,
        plano_id: this.planoFiltro() || undefined
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resposta: BeneficiariosPaginados) => {
          this.beneficiarios.set(resposta.dados);
          this.total.set(resposta.total);
          this.pagina.set(resposta.pagina);
          this.tamanho.set(resposta.tamanho);
          this.carregando.set(false);
        },
        error: (resposta: HttpErrorResponse) => {
          this.erro.set(mensagemDeErro(resposta));
          this.carregando.set(false);
        }
      });
  }

  protected carregarPlanos(): void {
    this.carregandoPlanos.set(true);

    this.planoServico
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (planos) => {
          this.planos.set(planos);
          this.carregandoPlanos.set(false);
        },
        error: (resposta: HttpErrorResponse) => {
          this.erro.set(mensagemDeErro(resposta));
          this.carregandoPlanos.set(false);
        }
      });
  }

  protected aplicarFiltros(): void {
    this.pagina.set(1);
    this.carregarBeneficiarios();
  }

  protected limparFiltros(): void {
    this.statusFiltro.set('');
    this.planoFiltro.set('');
    this.pagina.set(1);
    this.carregarBeneficiarios();
  }

  protected trocarStatusFiltro(valor: string): void {
    if (valor === 'ATIVO' || valor === 'INATIVO') {
      this.statusFiltro.set(valor);
      return;
    }

    this.statusFiltro.set('');
  }

  protected trocarPlanoFiltro(valor: string): void {
    this.planoFiltro.set(valor);
  }

  protected irParaPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas()) {
      return;
    }

    this.pagina.set(pagina);
    this.carregarBeneficiarios();
  }

  protected prepararCriacao(): void {
    this.editandoId.set(null);
    this.mensagem.set(null);
    this.formulario.reset({
      nome_completo: '',
      cpf: '',
      data_nascimento: '',
      plano_id: '',
      status: 'ATIVO'
    });
    this.formulario.controls.cpf.enable();
  }

  protected prepararEdicao(beneficiario: Beneficiario): void {
    this.editandoId.set(beneficiario.id);
    this.mensagem.set(null);
    this.formulario.reset({
      nome_completo: beneficiario.nome_completo,
      cpf: beneficiario.cpf,
      data_nascimento: beneficiario.data_nascimento,
      plano_id: beneficiario.plano_id,
      status: beneficiario.status
    });
    this.formulario.controls.cpf.disable();
  }

  protected cancelarEdicao(): void {
    this.prepararCriacao();
  }

  protected salvar(): void {
    this.mensagem.set(null);
    this.erro.set(null);

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.salvando.set(true);
    const editandoId = this.editandoId();

    if (editandoId) {
      const payload: BeneficiarioAtualizacao = {
        nome_completo: this.formulario.controls.nome_completo.getRawValue(),
        data_nascimento: this.formulario.controls.data_nascimento.getRawValue(),
        plano_id: this.formulario.controls.plano_id.getRawValue(),
        status: this.formulario.controls.status.getRawValue()
      };

      this.beneficiarioServico
        .atualizar(editandoId, payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.salvando.set(false);
            this.mensagem.set('Beneficiário atualizado com sucesso.');
            this.carregarBeneficiarios();
          },
          error: (resposta: HttpErrorResponse) => {
            this.salvando.set(false);
            this.erro.set(mensagemDeErro(resposta));
          }
        });

      return;
    }

    const payload: BeneficiarioCriacao = {
      nome_completo: this.formulario.controls.nome_completo.getRawValue(),
      cpf: this.formulario.controls.cpf.getRawValue(),
      data_nascimento: this.formulario.controls.data_nascimento.getRawValue(),
      plano_id: this.formulario.controls.plano_id.getRawValue()
    };

    this.beneficiarioServico
      .criar(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.salvando.set(false);
          this.mensagem.set('Beneficiário cadastrado com sucesso.');
          this.prepararCriacao();
          this.carregarBeneficiarios();
        },
        error: (resposta: HttpErrorResponse) => {
          this.salvando.set(false);
          this.erro.set(mensagemDeErro(resposta));
        }
      });
  }

  protected excluir(beneficiario: Beneficiario): void {
    this.mensagem.set(null);
    this.erro.set(null);

    if (!globalThis.confirm(`Excluir ${beneficiario.nome_completo}?`)) {
      return;
    }

    this.excluindoId.set(beneficiario.id);

    this.beneficiarioServico
      .excluir(beneficiario.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.excluindoId.set(null);
          this.mensagem.set('Beneficiário excluído com sucesso.');

          if (this.beneficiarios().length === 1 && this.pagina() > 1) {
            this.pagina.set(this.pagina() - 1);
          }

          this.carregarBeneficiarios();
        },
        error: (resposta: HttpErrorResponse) => {
          this.excluindoId.set(null);
          this.erro.set(mensagemDeErro(resposta));
        }
      });
  }

  protected nomePlano(planoId: string): string {
    return this.planos().find((plano) => plano.id === planoId)?.nome ?? 'Plano não encontrado';
  }

  protected erroControle(nome: string): string | null {
    const controle = this.formulario.get(nome);

    if (!controle || !controle.touched || !controle.errors) {
      return null;
    }

    if (controle.errors['required']) {
      return 'Campo obrigatório.';
    }

    if (controle.errors['minlength'] || controle.errors['maxlength']) {
      return 'Tamanho inválido.';
    }

    if (controle.errors['pattern']) {
      return 'Formato inválido.';
    }

    if (controle.errors['cpfInvalido']) {
      return 'CPF inválido.';
    }

    if (controle.errors['cpfRepetido']) {
      return 'CPF inválido.';
    }

    if (controle.errors['dataFuturaOuAtual']) {
      return 'Data de nascimento precisa estar no passado.';
    }

    return 'Valor inválido.';
  }

  private validarCpf(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const valor = String(control.value ?? '');

      if (!/^\d{11}$/.test(valor)) {
        return null;
      }

      const digitos = valor.split('').map(Number);
      const calcular = (quantidade: number, pesoInicial: number) => {
        let soma = 0;

        for (let i = 0; i < quantidade; i += 1) {
          soma += digitos[i] * (pesoInicial - i);
        }

        const resto = (soma * 10) % 11;
        return resto === 10 ? 0 : resto;
      };

      const primeiro = calcular(9, 10);
      const segundo = calcular(10, 11);

      if (digitos[9] !== primeiro || digitos[10] !== segundo) {
        return { cpfInvalido: true };
      }

      return null;
    };
  }

  private validarCpfRepetido(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const valor = String(control.value ?? '');

      if (!/^\d{11}$/.test(valor)) {
        return null;
      }

      const primeiro = valor[0];
      const repetido = valor.split('').every((digito) => digito === primeiro);

      return repetido ? { cpfRepetido: true } : null;
    };
  }

  private validarDataPassada(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const valor = String(control.value ?? '');

      if (!valor) {
        return null;
      }

      const data = new Date(`${valor}T00:00:00Z`);

      if (Number.isNaN(data.getTime())) {
        return { dataFuturaOuAtual: true };
      }

      const hoje = new Date();
      hoje.setUTCHours(0, 0, 0, 0);

      return data >= hoje ? { dataFuturaOuAtual: true } : null;
    };
  }
}
