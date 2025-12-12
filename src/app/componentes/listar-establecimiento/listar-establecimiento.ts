import { Component, OnInit, inject } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { Establecimiento, EstablecimientoModel } from '../../servicios/establecimiento';

@Component({
  selector: 'app-listar-establecimiento',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './listar-establecimiento.html',
  styleUrls: ['./listar-establecimiento.css']
})
export class ListarEstablecimiento implements OnInit {

  private establecimientoService = inject(Establecimiento);
  private location = inject(Location);
  private router = inject(Router);

  establecimientos: EstablecimientoModel[] = [];
  loading = false;
  mensaje = '';
  rawError: any = null;

  
  searchForm = new FormGroup({
    // Usamos 'identificador' como campo principal; mantener 'id' como compatibilidad si alguna ruta o binding antiguo lo usa
    identificador: new FormControl<string>('', Validators.required),
    id: new FormControl<string>('', Validators.nullValidator)
  });

  foundEstablishment: any = null;

  // edición
  editingId: string | null = null;
  editForm = new FormGroup({
    identificador: new FormControl<string>('', Validators.nullValidator),
    nombre: new FormControl<string>('', Validators.required),
    direccion: new FormControl<string>('', Validators.required),
    capacidad: new FormControl<number | null>(null, Validators.required)
  });

  ngOnInit(): void {
    this.cargarEstablecimientos();
  }

  cargarEstablecimientos() {
    this.loading = true;
    this.mensaje = '';
    this.establecimientoService.listarEstablecimientos().subscribe({
      next: (lista) => {
        this.establecimientos = lista || [];
        this.loading = false;
      },
      error: (err) => {
        console.error('Error al listar establecimientos', err);
        this.rawError = err;
        const status = err?.status ?? 'desconocido';
        const serverMsg = err?.error?.message ?? (typeof err?.error === 'string' ? err.error : null);
        this.mensaje = `❌ Error al cargar establecimientos (status: ${status})${serverMsg ? ': ' + serverMsg : ''}`;
        this.loading = false;
      }
    });
  }

  recargar() {
    this.cargarEstablecimientos();
  }

  // Buscar por 'identificador' en lugar de por 'id'
  buscarPorIdentificador() {
    // intentamos leer 'identificador' desde el formulario; soportamos control antiguo 'id' por compatibilidad
    const ident = (this.searchForm.value.identificador ?? this.searchForm.value.id ?? '').toString().trim();
    if (!ident) {
      this.mensaje = '⚠️ Ingresa un identificador válido.';
      return;
    }

    this.loading = true;
    this.mensaje = '';
    this.foundEstablishment = null;
    // usar el nuevo método del servicio que prueba rutas con 'identificador'
    this.establecimientoService.obtenerEstablecimientoPorIdentificador(ident).subscribe({
      next: (res) => {
        this.foundEstablishment = res ?? null;
        this.loading = false;
        if (!this.foundEstablishment) {
          // Si el backend no devolvió resultado por identificador, intentamos buscar por nombre en la lista local
          // limpiar rawError porque aún no hay un fallo definitivo
          this.rawError = null;
          this.buscarLocalPorNombre(ident);
        } else {
          // éxito: limpiar cualquier error previo
          this.rawError = null;
        }
      },
      error: (err) => {
        // Si ocurre un error (por ejemplo 404 en todas las rutas probadas), intentamos búsqueda por nombre local
        console.warn('No se encontró por identificador en backend, intentando búsqueda por nombre local', err);
        // No asignamos rawError todavía; la asignaremos sólo si la búsqueda local no encuentra nada.
        this.buscarLocalPorNombre(ident, err);
      }
    });
  }

  /**
   * Buscar en la lista local de establecimientos por el nombre (case-insensitive, includes).
   * Si la lista local está vacía, carga la lista y luego filtra.
   */
  buscarLocalPorNombre(query: string, originError?: any) {
    const q = (query || '').toString().trim().toLowerCase();
    if (!q) {
      this.mensaje = '⚠️ Ingresa un texto válido para buscar.';
      this.loading = false;
      return;
    }

    const handleList = (lista: EstablecimientoModel[]) => {
      const matches = (lista || []).filter(e => (e.nombre || '').toString().toLowerCase().includes(q));
      if (matches.length === 0) {
        this.foundEstablishment = null;
        this.mensaje = '⚠️ No se encontró ningún establecimiento por ese nombre.';
        // Si se proporcionó un error de origen (p.ej. fallo del backend), mostrarlo en la sección de respuesta cruda
        this.rawError = originError ?? null;
      } else {
        this.foundEstablishment = matches[0];
        this.mensaje = `✅ Se encontraron ${matches.length} coincidencia(s); mostrando la primera.`;
        // coincidencia encontrada: limpiar cualquier error previo
        this.rawError = null;
      }
      this.loading = false;
    };

    if (this.establecimientos && this.establecimientos.length > 0) {
      handleList(this.establecimientos);
      return;
    }

    // Si no hay establecimientos cargados, los solicitamos al servicio y luego filtramos
    this.establecimientoService.listarEstablecimientos().subscribe({
      next: (lista) => {
        this.establecimientos = lista || [];
        handleList(this.establecimientos);
      },
      error: (err) => {
        console.error('Error cargando establecimientos para búsqueda local', err);
        this.rawError = err;
        this.mensaje = '❌ Error al cargar establecimientos para búsqueda local.';
        this.loading = false;
      }
    });
  }

  limpiarBusqueda() {
    this.searchForm.reset();
    this.foundEstablishment = null;
    this.rawError = null;
    this.mensaje = '';

    this.cargarEstablecimientos();
  }

  // Inicia la edición de un establecimiento (puede venir de la lista o del resultado encontrado)
  startEdit(est: any) {
    const id = est?._id ?? est?.identificador ?? null;
    if (!id) {
      this.mensaje = '⚠️ No se pudo determinar el id del establecimiento para editar.';
      return;
    }
    this.editingId = id;
    this.editForm.setValue({
      identificador: est ? (est['identificador'] ?? '') : '',
      nombre: est?.nombre ?? '',
      direccion: est?.direccion ?? '',
      capacidad: est?.capacidad ?? null
    });
    this.mensaje = '';
    this.rawError = null;
  }

  cancelarEdicion() {
    this.editingId = null;
    this.editForm.reset();
    this.mensaje = '';
  }

  guardarEdicion() {
    if (!this.editingId) {
      this.mensaje = '⚠️ No hay un establecimiento seleccionado para editar.';
      return;
    }
    if (this.editForm.invalid) {
      this.mensaje = '⚠️ Completa los campos requeridos antes de guardar.';
      return;
    }

    const payload: any = {
      identificador: this.editForm.value.identificador,
      nombre: this.editForm.value.nombre,
      direccion: this.editForm.value.direccion,
      capacidad: this.editForm.value.capacidad
    };

    this.loading = true;
    this.establecimientoService.actualizarEstablecimiento(this.editingId, payload).subscribe({
      next: (res) => {
        this.mensaje = '✅ Establecimiento actualizado correctamente.';
        this.loading = false;
        // actualizar lista en memoria para reflejar cambios sin recarga
        this.establecimientos = this.establecimientos.map(e => {
          const id = e._id ?? e['identificador'];
          if (id === this.editingId) {
            return {...e, ...payload};
          }
          return e;
        });
        // si el foundEstablishment era el que editamos, actualizarlo
        if (this.foundEstablishment) {
          const fid = this.foundEstablishment._id ?? this.foundEstablishment['identificador'];
          if (fid === this.editingId) {
            this.foundEstablishment = {...this.foundEstablishment, ...payload};
          }
        }
        this.cancelarEdicion();
      },
      error: (err) => {
        console.error('Error actualizando establecimiento', err);
        this.rawError = err;
        const status = err?.status ?? 'desconocido';
        const serverMsg = err?.error?.message ?? (typeof err?.error === 'string' ? err.error : null);
        this.mensaje = `❌ Error al actualizar establecimiento (status: ${status})${serverMsg ? ': ' + serverMsg : ''}`;
        this.loading = false;
      }
    });
  }

  goBack() {
    try { this.location.back(); } catch (e) { console.warn('goBack failed', e); }
  }

  openEstablecimiento(est: any) {
    const id = est?._id ?? est?.identificador ?? null;
    if (!id) {
      this.mensaje = '⚠️ No se pudo determinar el identificador del establecimiento.';
      return;
    }
    // Navegar a la página de bicicletas del establecimiento pasando id como query param
    try {
      this.router.navigate(['establecimiento-listar-bicicleta'], { queryParams: { id } });
    } catch (e) {
      console.error('Error navegando a establecimiento-listar-bicicleta', e);
      this.mensaje = '❌ Error al abrir la página del establecimiento.';
    }
  }

}
