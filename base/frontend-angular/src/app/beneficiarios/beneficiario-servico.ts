import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE } from '../nucleo/api';
import {
  Beneficiario,
  BeneficiarioAtualizacao,
  BeneficiarioCriacao,
  BeneficiariosFiltro,
  BeneficiariosPaginados
} from './beneficiario';

@Injectable({ providedIn: 'root' })
export class BeneficiarioServico {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);

  listar(filtro: BeneficiariosFiltro): Observable<BeneficiariosPaginados> {
    let params = new HttpParams();

    if (filtro.pagina) {
      params = params.set('pagina', String(filtro.pagina));
    }

    if (filtro.tamanho) {
      params = params.set('tamanho', String(filtro.tamanho));
    }

    if (filtro.status) {
      params = params.set('status', filtro.status);
    }

    if (filtro.plano_id) {
      params = params.set('plano_id', filtro.plano_id);
    }

    return this.http.get<BeneficiariosPaginados>(`${this.base}/beneficiarios`, { params });
  }

  obter(id: string): Observable<Beneficiario> {
    return this.http.get<Beneficiario>(`${this.base}/beneficiarios/${id}`);
  }

  criar(payload: BeneficiarioCriacao): Observable<Beneficiario> {
    return this.http.post<Beneficiario>(`${this.base}/beneficiarios`, payload);
  }

  atualizar(id: string, payload: BeneficiarioAtualizacao): Observable<Beneficiario> {
    return this.http.put<Beneficiario>(`${this.base}/beneficiarios/${id}`, payload);
  }

  excluir(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/beneficiarios/${id}`);
  }
}
