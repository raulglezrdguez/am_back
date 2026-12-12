// ============================================================
// ejecutar en local con:
// npx tsx scripts/seed-geo.ts
// en atlas poner la cadena de conexion
// MONGO_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/am_db?retryWrites=true&w=majority
// ============================================================

import mongoose from "mongoose";
import * as dotenv from "dotenv";
import {
  ProvinceModel,
  MunicipalityModel,
  CenterModel,
} from "../models/geo.model.ts";

dotenv.config();

// ============================================================
// DATOS DE CUBA (Provincias y Municipios)
// IDs de provincia: 2 dígitos (ej. "25" Matanzas)
// IDs de municipio: 4 dígitos (ej. "2504" Colón)
// ============================================================

const provinces = [
  { id: "21", name: "Pinar del Río" },
  { id: "22", name: "Artemisa" }, // Antes La Habana (parte)
  { id: "23", name: "La Habana" },
  { id: "24", name: "Mayabeque" }, // Antes La Habana (parte)
  { id: "25", name: "Matanzas" },
  { id: "26", name: "Villa Clara" },
  { id: "27", name: "Cienfuegos" },
  { id: "28", name: "Sancti Spíritus" },
  { id: "29", name: "Ciego de Ávila" },
  { id: "30", name: "Camagüey" },
  { id: "31", name: "Las Tunas" },
  { id: "32", name: "Holguín" },
  { id: "33", name: "Granma" },
  { id: "34", name: "Santiago de Cuba" },
  { id: "35", name: "Guantánamo" },
  { id: "40", name: "Isla de la Juventud" }, // Municipio especial
];

// Formato: { id: "2504", name: "Colón", provinceId: "25" }
const municipalities: { id: string; name: string; provinceId: string }[] = [
  // --- PINAR DEL RÍO (21) ---
  // Fuente oficial lista 14 municipios. Los fragmentos de búsqueda no los muestran todos.
  // Completar con: Sandino, Mantua, Minas de Matahambre, Viñales, La Palma, Bahía Honda,
  // Candelaria, San Cristóbal, Los Palacios, Consolación del Sur, Pinar del Río, San Luis, San Juan y Martínez, Guane
  { id: "2101", name: "Sandino", provinceId: "21" },
  { id: "2102", name: "Mantua", provinceId: "21" },
  { id: "2103", name: "Minas de Matahambre", provinceId: "21" },
  { id: "2104", name: "Viñales", provinceId: "21" },
  { id: "2105", name: "La Palma", provinceId: "21" },
  { id: "2106", name: "Los Palacios", provinceId: "21" },
  { id: "2107", name: "Consolación del Sur", provinceId: "21" },
  { id: "2108", name: "Pinar del Río", provinceId: "21" },
  { id: "2109", name: "San Luis", provinceId: "21" },
  { id: "2110", name: "San Juan y Martínez", provinceId: "21" },
  { id: "2111", name: "Guane", provinceId: "21" },
  // Faltan: Bahía Honda, Candelaria, San Cristóbal (asignar IDs 2112-2114)

  // --- ARTEMISA (22) ---
  // Completar: Mariel, Guanajay, Caimito, Bauta, San Antonio de los Baños, Alquízar,
  // Artemisa, Candelaria, San Cristóbal, Bahía Honda, Güira de Melena
  { id: "2201", name: "Mariel", provinceId: "22" },
  { id: "2202", name: "Guanajay", provinceId: "22" },
  { id: "2203", name: "Caimito", provinceId: "22" },
  { id: "2204", name: "Bauta", provinceId: "22" },
  { id: "2205", name: "San Antonio de los Baños", provinceId: "22" },
  { id: "2206", name: "Alquízar", provinceId: "22" },
  { id: "2207", name: "Artemisa", provinceId: "22" },
  { id: "2208", name: "Candelaria", provinceId: "22" },
  { id: "2209", name: "San Cristóbal", provinceId: "22" },
  { id: "2210", name: "Bahía Honda", provinceId: "22" },
  { id: "2211", name: "Güira de Melena", provinceId: "22" },

  // --- LA HABANA (23) ---
  { id: "2301", name: "Playa", provinceId: "23" },
  { id: "2302", name: "Plaza de la Revolución", provinceId: "23" },
  { id: "2303", name: "Centro Habana", provinceId: "23" },
  { id: "2304", name: "La Habana Vieja", provinceId: "23" },
  { id: "2305", name: "Regla", provinceId: "23" },
  { id: "2306", name: "La Habana del Este", provinceId: "23" },
  { id: "2307", name: "Guanabacoa", provinceId: "23" },
  { id: "2308", name: "San Miguel del Padrón", provinceId: "23" },
  { id: "2309", name: "Diez de Octubre", provinceId: "23" },
  { id: "2310", name: "Cerro", provinceId: "23" },
  { id: "2311", name: "Marianao", provinceId: "23" },
  { id: "2312", name: "La Lisa", provinceId: "23" },
  { id: "2313", name: "Boyeros", provinceId: "23" },
  { id: "2314", name: "Arroyo Naranjo", provinceId: "23" },
  { id: "2315", name: "Cotorro", provinceId: "23" },

  // --- MAYABEQUE (24) ---
  { id: "2401", name: "Bejucal", provinceId: "24" },
  { id: "2402", name: "San José de las Lajas", provinceId: "24" },
  { id: "2403", name: "Jaruco", provinceId: "24" },
  { id: "2404", name: "Santa Cruz del Norte", provinceId: "24" },
  { id: "2405", name: "Madruga", provinceId: "24" },
  { id: "2406", name: "Nueva Paz", provinceId: "24" },
  { id: "2407", name: "San Nicolás", provinceId: "24" },
  { id: "2408", name: "Güines", provinceId: "24" },
  { id: "2409", name: "Melena del Sur", provinceId: "24" },
  { id: "2410", name: "Batabanó", provinceId: "24" },
  { id: "2411", name: "Quivicán", provinceId: "24" },

  // --- MATANZAS (25) ---
  { id: "2501", name: "Matanzas", provinceId: "25" },
  { id: "2502", name: "Cárdenas", provinceId: "25" },
  { id: "2503", name: "Martí", provinceId: "25" },
  { id: "2504", name: "Colón", provinceId: "25" },
  { id: "2505", name: "Perico", provinceId: "25" },
  { id: "2506", name: "Jovellanos", provinceId: "25" },
  { id: "2507", name: "Pedro Betancourt", provinceId: "25" },
  { id: "2508", name: "Limonar", provinceId: "25" },
  { id: "2509", name: "Unión de Reyes", provinceId: "25" },
  { id: "2510", name: "Ciénaga de Zapata", provinceId: "25" },
  { id: "2511", name: "Jagüey Grande", provinceId: "25" },
  { id: "2512", name: "Calimete", provinceId: "25" },
  { id: "2513", name: "Los Arabos", provinceId: "25" },
  { id: "2514", name: "Varadero", provinceId: "25" }, // Nota: Varadero es municipio desde 2011

  // --- VILLA CLARA (26) ---
  { id: "2601", name: "Corralillo", provinceId: "26" },
  { id: "2602", name: "Quemado de Güines", provinceId: "26" },
  { id: "2603", name: "Sagua la Grande", provinceId: "26" },
  { id: "2604", name: "Encrucijada", provinceId: "26" },
  { id: "2605", name: "Camajuaní", provinceId: "26" },
  { id: "2606", name: "Caibarién", provinceId: "26" },
  { id: "2607", name: "Remedios", provinceId: "26" },
  { id: "2608", name: "Placetas", provinceId: "26" },
  { id: "2609", name: "Santa Clara", provinceId: "26" },
  { id: "2610", name: "Cifuentes", provinceId: "26" },
  { id: "2611", name: "Santo Domingo", provinceId: "26" },
  { id: "2612", name: "Ranchuelo", provinceId: "26" },
  { id: "2613", name: "Manicaragua", provinceId: "26" },

  // --- CIENFUEGOS (27) ---
  { id: "2701", name: "Aguada de Pasajeros", provinceId: "27" },
  { id: "2702", name: "Rodas", provinceId: "27" },
  { id: "2703", name: "Palmira", provinceId: "27" },
  { id: "2704", name: "Lajas", provinceId: "27" },
  { id: "2705", name: "Cruces", provinceId: "27" },
  { id: "2706", name: "Cumanayagua", provinceId: "27" },
  { id: "2707", name: "Cienfuegos", provinceId: "27" },
  { id: "2708", name: "Abreus", provinceId: "27" },

  // --- SANCTI SPÍRITUS (28) ---
  { id: "2801", name: "Yaguajay", provinceId: "28" },
  { id: "2802", name: "Jatibonico", provinceId: "28" },
  { id: "2803", name: "Taguasco", provinceId: "28" },
  { id: "2804", name: "Cabaiguán", provinceId: "28" },
  { id: "2805", name: "Fomento", provinceId: "28" },
  { id: "2806", name: "Trinidad", provinceId: "28" },
  { id: "2807", name: "Sancti Spíritus", provinceId: "28" },
  { id: "2808", name: "La Sierpe", provinceId: "28" },

  // --- CIEGO DE ÁVILA (29) ---
  { id: "2901", name: "Chambas", provinceId: "29" },
  { id: "2902", name: "Morón", provinceId: "29" },
  { id: "2903", name: "Bolivia", provinceId: "29" },
  { id: "2904", name: "Primero de Enero", provinceId: "29" },
  { id: "2905", name: "Ciro Redondo", provinceId: "29" },
  { id: "2906", name: "Florencia", provinceId: "29" },
  { id: "2907", name: "Majagua", provinceId: "29" },
  { id: "2908", name: "Ciego de Ávila", provinceId: "29" },
  { id: "2909", name: "Venezuela", provinceId: "29" },
  { id: "2910", name: "Baraguá", provinceId: "29" },

  // --- CAMAGÜEY (30) ---
  { id: "3001", name: "Carlos Manuel de Céspedes", provinceId: "30" },
  { id: "3002", name: "Esmeralda", provinceId: "30" },
  { id: "3003", name: "Sierra de Cubitas", provinceId: "30" },
  { id: "3004", name: "Minas", provinceId: "30" },
  { id: "3005", name: "Nuevitas", provinceId: "30" },
  { id: "3006", name: "Guáimaro", provinceId: "30" },
  { id: "3007", name: "Sibanicú", provinceId: "30" },
  { id: "3008", name: "Camagüey", provinceId: "30" },
  { id: "3009", name: "Florida", provinceId: "30" },
  { id: "3010", name: "Vertientes", provinceId: "30" },
  { id: "3011", name: "Jimaguayú", provinceId: "30" },
  { id: "3012", name: "Najasa", provinceId: "30" },
  { id: "3013", name: "Santa Cruz del Sur", provinceId: "30" },

  // --- LAS TUNAS (31) ---
  { id: "3101", name: "Manatí", provinceId: "31" },
  { id: "3102", name: "Puerto Padre", provinceId: "31" },
  { id: "3103", name: "Jesús Menéndez", provinceId: "31" },
  { id: "3104", name: "Majibacoa", provinceId: "31" },
  { id: "3105", name: "Las Tunas", provinceId: "31" },
  { id: "3106", name: "Jobabo", provinceId: "31" },
  { id: "3107", name: "Colombia", provinceId: "31" },
  { id: "3108", name: "Amancio", provinceId: "31" },

  // --- HOLGUÍN (32) ---
  { id: "3201", name: "Gibara", provinceId: "32" },
  { id: "3202", name: "Rafael Freyre", provinceId: "32" },
  { id: "3203", name: "Banes", provinceId: "32" },
  { id: "3204", name: "Antilla", provinceId: "32" },
  { id: "3205", name: "Báguanos", provinceId: "32" },
  { id: "3206", name: "Holguín", provinceId: "32" },
  { id: "3207", name: "Calixto García", provinceId: "32" },
  { id: "3208", name: "Cacocum", provinceId: "32" },
  { id: "3209", name: "Urbano Noris", provinceId: "32" },
  { id: "3210", name: "Cueto", provinceId: "32" },
  { id: "3211", name: "Mayarí", provinceId: "32" },
  { id: "3212", name: "Frank País", provinceId: "32" },
  { id: "3213", name: "Sagua de Tánamo", provinceId: "32" },
  { id: "3214", name: "Moa", provinceId: "32" },

  // --- GRANMA (33) ---
  // Según Ministerio de Educación, tiene 13 municipios [citation:6]
  { id: "3301", name: "Río Cauto", provinceId: "33" },
  { id: "3302", name: "Cauto Cristo", provinceId: "33" },
  { id: "3303", name: "Jiguaní", provinceId: "33" },
  { id: "3304", name: "Bayamo", provinceId: "33" },
  { id: "3305", name: "Yara", provinceId: "33" },
  { id: "3306", name: "Manzanillo", provinceId: "33" },
  { id: "3307", name: "Campechuela", provinceId: "33" },
  { id: "3308", name: "Media Luna", provinceId: "33" },
  { id: "3309", name: "Niquero", provinceId: "33" },
  { id: "3310", name: "Pilón", provinceId: "33" },
  { id: "3311", name: "Bartolomé Masó", provinceId: "33" },
  { id: "3312", name: "Buey Arriba", provinceId: "33" },
  { id: "3313", name: "Guisa", provinceId: "33" },

  // --- SANTIAGO DE CUBA (34) ---
  { id: "3401", name: "Contramaestre", provinceId: "34" },
  { id: "3402", name: "Mella", provinceId: "34" },
  { id: "3403", name: "San Luis", provinceId: "34" },
  { id: "3404", name: "Segundo Frente", provinceId: "34" },
  { id: "3405", name: "Songo-La Maya", provinceId: "34" },
  { id: "3406", name: "Santiago de Cuba", provinceId: "34" },
  { id: "3407", name: "Palma Soriano", provinceId: "34" },
  { id: "3408", name: "Tercer Frente", provinceId: "34" },
  { id: "3409", name: "Guamá", provinceId: "34" },

  // --- GUANTÁNAMO (35) ---
  { id: "3501", name: "El Salvador", provinceId: "35" },
  { id: "3502", name: "Guantánamo", provinceId: "35" },
  { id: "3503", name: "Yateras", provinceId: "35" },
  { id: "3504", name: "Baracoa", provinceId: "35" },
  { id: "3505", name: "Maisí", provinceId: "35" },
  { id: "3506", name: "Imías", provinceId: "35" },
  { id: "3507", name: "San Antonio del Sur", provinceId: "35" },
  { id: "3508", name: "Manuel Tames", provinceId: "35" },
  { id: "3509", name: "Caimanera", provinceId: "35" },
  { id: "3510", name: "Niceto Pérez", provinceId: "35" },

  // --- ISLA DE LA JUVENTUD (40) ---
  { id: "4001", name: "Isla de la Juventud", provinceId: "40" },
];

// centros
const centers: {
  id: string;
  name: string;
  municipalityId: string;
  provinceId: string;
  centerType: string;
  consecutive: string;
}[] = [
  {
    id: "25010101",
    name: "Hospital General Docente Comandante Faustino Pérez Hernández",
    municipalityId: "2501",
    provinceId: "25",
    centerType: "01",
    consecutive: "01",
  },
  {
    id: "25040101",
    name: "Hospital General Docente Mario Muñoz Monroy",
    municipalityId: "2504",
    provinceId: "25",
    centerType: "01",
    consecutive: "01",
  },
];

// ============================================================
// LÓGICA DE SEED
// ============================================================

async function seed() {
  const uri = process.env.MONGO_URI || "mongodb://localhost:27017/am_back";

  try {
    await mongoose.connect(uri);
    console.log("✅ Conectado a MongoDB");

    // 1. Limpiar colecciones (opcional, para evitar duplicados en pruebas)
    // ⚠️ Comentar en producción si no quieres borrar datos existentes
    await MunicipalityModel.deleteMany({});
    await ProvinceModel.deleteMany({});
    await CenterModel.deleteMany({});

    // 2. Insertar Provincias
    const provCount = await ProvinceModel.countDocuments();
    if (provCount === 0) {
      await ProvinceModel.insertMany(provinces);
      console.log(`✅ Insertadas ${provinces.length} provincias`);
    } else {
      console.log(`ℹ️ Ya existen ${provCount} provincias, saltando...`);
    }

    // 3. Insertar Municipios
    const munCount = await MunicipalityModel.countDocuments();
    if (munCount === 0) {
      // Insertar en lotes para evitar problemas de memoria (opcional)
      await MunicipalityModel.insertMany(municipalities, { ordered: false });
      console.log(`✅ Insertados ${municipalities.length} municipios`);
    } else {
      console.log(`ℹ️ Ya existen ${munCount} municipios, saltando...`);
    }

    // 3. Insertar Centros (si tuvieras datos de centros, similar a provincias y municipios)
    const centerCount = await CenterModel.countDocuments();
    if (centerCount === 0) {
      await CenterModel.insertMany(centers);
      console.log(`✅ Insertados ${centers.length} centros`);
    } else {
      console.log(`ℹ️ Ya existen ${centerCount} centros, saltando...`);
    }

    // 4. Verificación rápida
    const finalProv = await ProvinceModel.countDocuments();
    const finalMun = await MunicipalityModel.countDocuments();
    console.log(
      `📊 Total en DB: ${finalProv} provincias, ${finalMun} municipios`,
    );
  } catch (err) {
    console.error("❌ Error en seed:", err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log("🔌 Desconectado");
  }
}

seed();
