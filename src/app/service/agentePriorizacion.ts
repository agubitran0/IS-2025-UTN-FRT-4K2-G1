import { Ingreso } from "../../models/ingreso.js";
import { NivelEmergencia } from "../../models/nivelEmergencia.js";

interface PuntuacionPaciente {
  ingreso: Ingreso;
  puntuacion: number;
  razones: string[];
}

export class AgentePriorizacion {
  /**
   * Analiza los pacientes con el mismo nivel de urgencia y sugiere cuál atender primero
   * @param ingresos Lista de ingresos pendientes
   * @returns El ingreso sugerido o null si no hay pacientes
   */
  public sugerirPacientePrioritario(ingresos: Ingreso[]): Ingreso | null {
    if (ingresos.length === 0) {
      return null;
    }

    if (ingresos.length === 1) {
      return ingresos[0];
    }

    // Agrupar por nivel de urgencia
    const ingresosPorNivel = this.agruparPorNivelUrgencia(ingresos);

    // Para cada nivel, encontrar el más prioritario
    const sugerencias: PuntuacionPaciente[] = [];

    for (const [nivel, ingresosDelNivel] of Object.entries(ingresosPorNivel)) {
      if (ingresosDelNivel.length > 1) {
        // Solo analizar si hay más de un paciente con el mismo nivel
        const puntuaciones = ingresosDelNivel.map((ingreso) =>
          this.calcularPuntuacion(ingreso),
        );
        sugerencias.push(...puntuaciones);
      } else if (ingresosDelNivel.length === 1) {
        // Si solo hay uno, también lo incluimos con puntuación base
        sugerencias.push(this.calcularPuntuacion(ingresosDelNivel[0]));
      }
    }

    // Ordenar por puntuación (mayor puntuación = mayor prioridad)
    sugerencias.sort((a, b) => b.puntuacion - a.puntuacion);

    // Si hay empate en la puntuación más alta, usar el que llegó primero
    const mayorPuntuacion = sugerencias[0].puntuacion;
    const candidatos = sugerencias.filter((p) => p.puntuacion === mayorPuntuacion);

    if (candidatos.length > 1) {
      candidatos.sort(
        (a, b) =>
          a.ingreso.FechaIngreso.getTime() - b.ingreso.FechaIngreso.getTime(),
      );
    }

    return candidatos[0].ingreso;
  }

  /**
   * Agrupa los ingresos por nivel de urgencia
   */
  private agruparPorNivelUrgencia(
    ingresos: Ingreso[],
  ): Record<string, Ingreso[]> {
    const agrupados: Record<string, Ingreso[]> = {};

    for (const ingreso of ingresos) {
      const nivel = ingreso.NivelEmergencia.descripcion;
      if (!agrupados[nivel]) {
        agrupados[nivel] = [];
      }
      agrupados[nivel].push(ingreso);
    }

    return agrupados;
  }

  /**
   * Calcula una puntuación de prioridad para un ingreso
   * Mayor puntuación = mayor prioridad
   */
  private calcularPuntuacion(ingreso: Ingreso): PuntuacionPaciente {
    let puntuacion = 0;
    const razones: string[] = [];

    // Analizar signos vitales
    const temp = ingreso.Temperatura;
    const fc = ingreso.FrecuenciaCardiaca;
    const fr = ingreso.FrecuenciaRespiratoria;
    const taSistolica = ingreso.TensionArterialSistolica;
    const taDiastolica = ingreso.TensionArterialDiastolica;

    // Temperatura anormal (fiebre alta o hipotermia)
    if (temp > 38.5) {
      puntuacion += 15;
      razones.push(`Fiebre alta (${temp.toFixed(1)}°C)`);
    } else if (temp < 36) {
      puntuacion += 20;
      razones.push(`Hipotermia (${temp.toFixed(1)}°C)`);
    } else if (temp > 37.5) {
      puntuacion += 5;
    }

    // Frecuencia cardíaca anormal
    if (fc > 120) {
      puntuacion += 15;
      razones.push(`Taquicardia (${fc} bpm)`);
    } else if (fc < 60) {
      puntuacion += 15;
      razones.push(`Bradicardia (${fc} bpm)`);
    } else if (fc > 100) {
      puntuacion += 5;
    }

    // Frecuencia respiratoria anormal
    if (fr > 24) {
      puntuacion += 15;
      razones.push(`Taquipnea (${fr} rpm)`);
    } else if (fr < 12) {
      puntuacion += 20;
      razones.push(`Bradipnea (${fr} rpm)`);
    } else if (fr > 20) {
      puntuacion += 5;
    }

    // Tensión arterial anormal
    if (taSistolica > 180 || taDiastolica > 120) {
      puntuacion += 20;
      razones.push(`Hipertensión severa (${taSistolica}/${taDiastolica})`);
    } else if (taSistolica < 90 || taDiastolica < 60) {
      puntuacion += 25;
      razones.push(`Hipotensión (${taSistolica}/${taDiastolica})`);
    } else if (taSistolica > 140 || taDiastolica > 90) {
      puntuacion += 5;
    }

    // Analizar el informe/observaciones
    const informe = ingreso.Informe.toLowerCase();
    const palabrasUrgentes = [
      "dolor",
      "dolor intenso",
      "dolor severo",
      "sangrado",
      "hemorragia",
      "desmayo",
      "pérdida de conciencia",
      "convulsión",
      "trauma",
      "fractura",
      "quemadura",
      "dificultad respiratoria",
      "dolor de pecho",
      "dolor torácico",
      "náusea",
      "vómito",
      "diarrea",
      "fiebre",
      "mareo",
      "debilidad",
    ];

    const palabrasCriticas = [
      "dolor intenso",
      "dolor severo",
      "sangrado",
      "hemorragia",
      "desmayo",
      "pérdida de conciencia",
      "convulsión",
      "trauma",
      "fractura",
      "quemadura",
      "dificultad respiratoria",
      "dolor de pecho",
      "dolor torácico",
    ];

    let palabrasEncontradas = 0;
    let palabrasCriticasEncontradas = 0;

    for (const palabra of palabrasUrgentes) {
      if (informe.includes(palabra)) {
        palabrasEncontradas++;
        if (palabrasCriticas.includes(palabra)) {
          palabrasCriticasEncontradas++;
        }
      }
    }

    if (palabrasCriticasEncontradas > 0) {
      puntuacion += palabrasCriticasEncontradas * 10;
      razones.push(
        `${palabrasCriticasEncontradas} síntoma(s) crítico(s) en informe`,
      );
    } else if (palabrasEncontradas > 0) {
      puntuacion += palabrasEncontradas * 3;
      razones.push(`${palabrasEncontradas} síntoma(s) en informe`);
    }

    // Tiempo de espera (más tiempo = más prioridad, pero con menor peso)
    const tiempoEspera = Date.now() - ingreso.FechaIngreso.getTime();
    const minutosEspera = tiempoEspera / (1000 * 60);
    if (minutosEspera > 30) {
      puntuacion += 5;
      razones.push(`Más de 30 minutos en espera`);
    } else if (minutosEspera > 15) {
      puntuacion += 2;
    }

    return {
      ingreso,
      puntuacion,
      razones: razones.length > 0 ? razones : ["Sin indicadores especiales"],
    };
  }

  /**
   * Obtiene las razones de priorización para un ingreso específico
   */
  public obtenerRazonesPriorizacion(ingreso: Ingreso): string[] {
    const resultado = this.calcularPuntuacion(ingreso);
    return resultado.razones;
  }
}

