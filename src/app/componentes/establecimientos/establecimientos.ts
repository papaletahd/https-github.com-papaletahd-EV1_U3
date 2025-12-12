import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Establecimiento, EstablecimientoModel } from '../../servicios/establecimiento';

@Component({
  selector: 'app-establecimientos',
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './establecimientos.html',
  styleUrl: './establecimientos.css',
})
export class Establecimientos implements OnInit {

  private location = inject(Location);
  private establecimientoService = inject(Establecimiento);

  establecimientosList: EstablecimientoModel[] = [];
  selectedEstablecimientoId: string | null = null;
  selectedEstablecimiento: EstablecimientoModel | null = null;

  // QR generator state
  qrSelectionNumber: number = 1; // numeric input for estacionamiento
  // number part for identificador (user input)
  numberForIdentificador: number | null = null;
  qrImageUrl: string | null = null;
  targetUrl: string | null = null;

  ngOnInit(): void {
    this.cargarEstablecimientos();
  }

  cargarEstablecimientos() {
    this.establecimientoService.listarEstablecimientos().subscribe({
      next: (lista) => this.establecimientosList = lista || [],
      error: (err) => { console.warn('Error cargando establecimientos', err); this.establecimientosList = []; }
    });
  }

  onSelectEstablecimiento(id: string | null) {
    this.selectedEstablecimientoId = id;
  this.selectedEstablecimiento = this.establecimientosList.find(e => (e._id === id) || (e['identificador'] === id)) || null;
    // reset generated QR when selection changes
    this.numberForIdentificador = null;
    this.qrImageUrl = null;
    this.targetUrl = null;
  }

  getIdentPrefix(): string {
  const name = this.selectedEstablecimiento?.nombre ?? this.selectedEstablecimiento?.['identificador'] ?? '';
    if (!name) return '';
    const m = name.toString().trim().match(/[A-Za-z0-9]/);
    return m ? m[0].toString().toUpperCase() : '';
  }

  generarQR() {
    if (!this.selectedEstablecimiento) {
      alert('Por favor selecciona primero un establecimiento.');
      return;
    }
    const prefix = this.getIdentPrefix();
    const numberPart = (this.numberForIdentificador ?? 1).toString();
    const identificador = prefix ? `${prefix}${numberPart}` : numberPart;
    const estacionamiento = `A${this.qrSelectionNumber ?? 1}`;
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

  goBack(): void {
    try {
      this.location.back();
    } catch (e) {
      console.warn('goBack failed', e);
    }
  }
}
