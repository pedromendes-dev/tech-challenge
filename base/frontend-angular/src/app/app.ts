import { Component } from '@angular/core';

import { BeneficiariosArea } from './beneficiarios/beneficiarios-area';
import { PlanosLista } from './planos/planos-lista';

@Component({
  selector: 'app-root',
  imports: [PlanosLista, BeneficiariosArea],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {}
