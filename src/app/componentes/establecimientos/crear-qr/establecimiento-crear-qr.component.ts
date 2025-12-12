import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Establecimiento, EstablecimientoModel } from '../../../servicios/establecimiento';

@Component({
  selector: 'app-establecimiento-crear-qr',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './establecimiento-crear-qr.component.html',
  styleUrls: ['./establecimiento-crear-qr.component.css']
})
export class EstablecimientoCrearQrComponent implements OnInit {
  private establecimientoService = inject(Establecimiento);

  establecimientosList: EstablecimientoModel[] = [];
  selectedEstablecimiento: EstablecimientoModel | null = null;

  // prefijo calculado a partir del nombre/identificador
  prefix: string = '';
  numeroIdentificador: number | null = null;
  estacionamientoNumero: number | null = 1;

  targetUrl: string | null = null;
  qrImageUrl: string | null = null;

  ngOnInit(): void {
    this.cargarEstablecimientos();
  }

  cargarEstablecimientos() {
    this.establecimientoService.listarEstablecimientos().subscribe({
      next: (lista) => this.establecimientosList = lista || [],
      error: (err) => { console.warn('Error cargando establecimientos', err); this.establecimientosList = []; }
    });
  }

  onEstablecimientoChange() {
    if (!this.selectedEstablecimiento) {
      this.prefix = '';
      return;
    }
    const name = this.selectedEstablecimiento.nombre ?? this.selectedEstablecimiento['identificador'] ?? '';
    const m = name.toString().trim().match(/[A-Za-z0-9]/);
    this.prefix = m ? m[0].toString().toUpperCase() : '';
    // reset values
    this.numeroIdentificador = null;
    this.qrImageUrl = null;
    this.targetUrl = null;
  }

  puedeGenerar(): boolean {
    return !!this.selectedEstablecimiento && !!this.numeroIdentificador && !!this.estacionamientoNumero;
  }

  generarQR() {
    if (!this.selectedEstablecimiento) {
      alert('Selecciona primero un establecimiento.');
      return;
    }
    const numberPart = (this.numeroIdentificador ?? 1).toString();
    const identificador = this.prefix ? `${this.prefix}${numberPart}` : numberPart;
    const estacionamiento = `A${this.estacionamientoNumero ?? 1}`;
    const base = window.location.origin;
    const path = '/bicicleta-estudiante-crear';
    const url = `${base}${path}?estacionamiento=${encodeURIComponent(estacionamiento)}&identificador=${encodeURIComponent(identificador)}`;
    this.targetUrl = url;
    this.qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(url)}`;
  }

  copiarUrl() {
    if (!this.targetUrl) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(this.targetUrl);
    } else {
      const t = document.createElement('textarea');
      t.value = this.targetUrl;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      document.body.removeChild(t);
    }
  }
}
