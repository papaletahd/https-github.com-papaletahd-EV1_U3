import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { Bicicleta } from '../../servicios/bicicleta';

@Component({
  selector: 'app-establecimiento-listar-bicicleta',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './establecimiento-listar-bicicleta.component.html',
  styleUrls: ['./establecimiento-listar-bicicleta.component.css']
})
export class EstablecimientoListarBicicletaComponent implements OnInit {
  establecimientoId: string | null = null;
  selectedDate: string = '';
  fromDate: string = '';
  toDate: string = '';
  rangeMode: boolean = false;
  bicicletas: any[] = [];
  establecimiento: any = null;
  estudiantes: any[] = [];
  loading = false;
  error: string = '';
  showBicicletas = false;
  today: string = new Date().toISOString().split('T')[0];

  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private bicicletaService = inject(Bicicleta);

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    // Obtener id desde query params
    this.route.queryParamMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.establecimientoId = id;
      }
      this.loadEstablecimientoInfo();
    });
  }

  loadEstablecimientoInfo(): void {
    this.http.get(`https://backend-registroformulario.onrender.com/api-backend-prueba/establecimiento/${this.establecimientoId}`)
      .subscribe({
        next: (data: any) => {
          this.establecimiento = data;
          this.estudiantes = data.estudiantes || [];
        },
        error: (err) => {
          this.error = 'Error loading establishment information';
          console.error(err);
        }
      });
  }

  cargarBicicletas(): void {
    if (!this.selectedDate) {
      this.error = 'Por favor selecciona una fecha';
      return;
    }

    if (!this.establecimientoId) {
      this.error = 'Identificador del establecimiento no disponible';
      return;
    }

    this.loading = true;
    this.error = '';
    this.bicicletas = [];

    const formattedDate = this.formatDate(this.selectedDate);
    const apiUrl = `https://backend-registroformulario.onrender.com/api-backend-prueba/bicicleta/establecimiento/${this.establecimientoId}/fecha/${formattedDate}`;

    this.http.get(apiUrl).subscribe({
      next: (data: any) => {
        this.bicicletas = Array.isArray(data) ? data : data.data || [];
        this.loading = false;

        if (this.bicicletas.length === 0) {
          this.error = 'No hay información de bicicletas para la fecha seleccionada';
        }
      },
      error: (err) => {
        // si el endpoint por fecha no existe o falla, intentar cargar todas las bicicletas y filtrar localmente
        console.warn('Endpoint fecha failed, fallback a listar y filtrar localmente', err);
        this.bicicletas = [];
        this.bicicletaService.listarBicicletas().subscribe({
          next: (lista) => {
            const target = (lista || []).filter((b: any) => {
              const bFecha = this.parseDateFromBici(b);
              const bEstId = b.establecimiento?._id ?? b.establecimiento ?? b.identificador ?? b.ubicacion ?? null;
              return bEstId == this.establecimientoId && bFecha === formattedDate;
            });
            this.bicicletas = target;
            this.loading = false;
            if (this.bicicletas.length === 0) {
              this.error = 'No hay información de bicicletas para la fecha seleccionada';
            }
          },
          error: (e) => {
            this.loading = false;
            this.error = 'Error al cargar las bicicletas. Por favor intenta de nuevo.';
            console.error(e);
          }
        });
      }
    });
  }

  /** Buscar bicicletas por rango de fechas: filtrar cliente-side usando listarBicicletas() */
  cargarBicicletasRango(): void {
    if (!this.fromDate || !this.toDate) {
      this.error = 'Por favor selecciona ambas fechas (desde y hasta)';
      return;
    }
    if (!this.establecimientoId) {
      this.error = 'Identificador del establecimiento no disponible';
      return;
    }

    const desde = new Date(this.fromDate);
    const hasta = new Date(this.toDate);
    if (desde > hasta) {
      this.error = 'La fecha "desde" no puede ser mayor que "hasta"';
      return;
    }

    this.loading = true;
    this.error = '';
    this.bicicletaService.listarBicicletas().subscribe({
      next: (lista) => {
        const matches = (lista || []).filter((b: any) => {
          const bFechaStr = this.parseDateFromBici(b);
          if (!bFechaStr) return false;
          const bDate = new Date(bFechaStr);
          const bEstId = b.establecimiento?._id ?? b.establecimiento ?? b.identificador ?? b.ubicacion ?? null;
          return (bEstId == this.establecimientoId) && (bDate >= desde && bDate <= hasta);
        });
        this.bicicletas = matches;
        this.loading = false;
        if (this.bicicletas.length === 0) {
          this.error = 'No se encontraron bicicletas en el rango seleccionado.';
        }
      },
      error: (err) => {
        this.loading = false;
        this.error = 'Error al obtener bicicletas para búsqueda por rango.';
        console.error(err);
      }
    });
  }

  formatDate(dateString: string): string {
    // normalizar a YYYY-MM-DD
    if (!dateString) return '';
    const d = new Date(dateString);
    return d.toISOString().split('T')[0];
  }

  /** Extrae una cadena YYYY-MM-DD desde el objeto bicicleta según campos comunes */
  parseDateFromBici(b: any): string | null {
    const candidates = [b.fechaRegistro, b.fecha, b.createdAt, b.fecha_registro];
    for (const c of candidates) {
      if (!c) continue;
      try {
        const d = new Date(c);
        if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
      } catch(e) { continue; }
    }
    return null;
  }

  toggleBicicletas(): void {
    this.showBicicletas = !this.showBicicletas;
  }

  goBack(): void {
    try {
      this.location.back();
    } catch (e) {
      console.warn('goBack failed', e);
    }
  }

  /** Set selectedDate to today and load bikes */
  setToday(): void {
    this.selectedDate = this.today;
    this.cargarBicicletas();
  }

  /** Set selectedDate to yesterday and load bikes */
  setYesterday(): void {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    this.selectedDate = d.toISOString().split('T')[0];
    this.cargarBicicletas();
  }
}
