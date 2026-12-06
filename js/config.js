export const ADMIN_EMAIL = "alejandr92009@hotmail.com";

export const firebaseConfig = {
  apiKey: "AIzaSyAaod77oOcmeZKAJ0lvR1s5PDq23ob6CFI",
  authDomain: "forgelifting-636d9.firebaseapp.com",
  databaseURL: "https://forgelifting-636d9-default-rtdb.firebaseio.com",
  projectId: "forgelifting-636d9",
  storageBucket: "forgelifting-636d9.firebasestorage.app",
  messagingSenderId: "476741821266",
  appId: "1:476741821266:web:f90ce2ecb43f833b1fd08b"
};

// Feature flags: cambia vlogs a true cuando publiques contenido de Vlogs
export const FEATURES = {
  vlogs: false,
  nutritionCalculator: true
};

export const ICON_SQUAT = `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><line x1="10" y1="8" x2="10" y2="40" stroke="currentColor" stroke-width="3"/><line x1="38" y1="8" x2="38" y2="40" stroke="currentColor" stroke-width="3"/><line x1="3" y1="17" x2="45" y2="17" stroke="currentColor" stroke-width="4"/><circle cx="7" cy="17" r="5" fill="currentColor"/><circle cx="41" cy="17" r="5" fill="currentColor"/></svg>`;
export const ICON_BENCH = `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="13" y="29" width="22" height="6" rx="1.5" fill="currentColor"/><line x1="15" y1="35" x2="15" y2="41" stroke="currentColor" stroke-width="3"/><line x1="33" y1="35" x2="33" y2="41" stroke="currentColor" stroke-width="3"/><line x1="3" y1="15" x2="45" y2="15" stroke="currentColor" stroke-width="4"/><circle cx="7" cy="15" r="5" fill="currentColor"/><circle cx="41" cy="15" r="5" fill="currentColor"/></svg>`;
export const ICON_DEADLIFT = `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><line x1="3" y1="24" x2="45" y2="24" stroke="currentColor" stroke-width="4"/><circle cx="7" cy="24" r="6.5" fill="currentColor"/><circle cx="41" cy="24" r="6.5" fill="currentColor"/></svg>`;

export const MOVEMENT_GROUPS = [
  {
    key: 'sentadilla',
    label: 'Sentadilla',
    shortLabel: 'SQ',
    defaultTitle: 'Sentadilla',
    color: 'blue',
    icon: ICON_SQUAT
  },
  {
    key: 'pressBanca',
    label: 'Press Banca',
    shortLabel: 'BP',
    defaultTitle: 'Press Banca',
    color: 'yellow',
    icon: ICON_BENCH
  },
  {
    key: 'pesoMuerto',
    label: 'Peso Muerto',
    shortLabel: 'DL',
    defaultTitle: 'Peso Muerto',
    color: 'red',
    icon: ICON_DEADLIFT
  }
];

export const MOVEMENT_GROUP_MAP = Object.fromEntries(
  MOVEMENT_GROUPS.map((g) => [g.key, g])
);

export const PAIN_AREAS = [
  'Lumbar',
  'Hombro',
  'Codo',
  'Muñeca',
  'Cadera',
  'Rodilla',
  'Aductor',
  'Isquiotibiales',
  'Cuello/Trapecio'
];

export const SENSATION_LABELS = {
  1: 'Muy pesada / Agotado',
  2: 'Pesada',
  3: 'Normal / Controlada',
  4: 'Sólida / Buena',
  5: 'Explosiva / Óptima'
};

export const RPE_VALUES = ['6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10'];

export const IPF_WEIGHT_CLASSES = {
  male: ['53 kg (Sub-Jr/Jr)', '59 kg', '66 kg', '74 kg', '83 kg', '93 kg', '105 kg', '120 kg', '+120 kg'],
  female: ['43 kg (Sub-Jr/Jr)', '47 kg', '52 kg', '57 kg', '63 kg', '69 kg', '76 kg', '84 kg', '+84 kg']
};

export const EXERCISE_LIBRARY = [
  { name: "Spoto Press", tag: "Press Banca", category: "Banca", youtubeId: "B332O3mll5U", desc: "Pausa en el aire 2-3 cm sobre el pecho. Fortalece el punto de estancamiento y el control del trayecto de la barra.", image: "https://img.youtube.com/vi/B332O3mll5U/mqdefault.jpg" },
  { name: "Larsen Press", tag: "Press Banca", category: "Banca", youtubeId: "0x-f21zQYmE", desc: "Press banca sin apoyo de pies en el suelo. Aumenta la estabilidad del torso y elimina la ayuda del leg drive.", image: "https://img.youtube.com/vi/0x-f21zQYmE/mqdefault.jpg" },
  { name: "Press Banca Pin Press", tag: "Press Banca", category: "Banca", youtubeId: "e50S5e_A2_E", desc: "Salida desde los pines de la jaula. Desarrolla fuerza concéntrica pura y tasa de desarrollo de fuerza (RFD).", image: "https://img.youtube.com/vi/e50S5e_A2_E/mqdefault.jpg" },
  { name: "Press Banca con Pausa Larga (3-5s)", tag: "Press Banca", category: "Banca", youtubeId: "8I4eZk2vR7M", desc: "Sostén estricto en el pecho. Mejora la estabilidad, la tolerancia al estiramiento y la solidez en la orden del referee.", image: "https://img.youtube.com/vi/8I4eZk2vR7M/mqdefault.jpg" },
  { name: "JM Press", tag: "Press Banca / Tríceps", category: "Banca", youtubeId: "2_T3N8vN3S8", desc: "Híbrido entre press cerrado y extensión de tríceps. Esencial para la fuerza de bloqueo final en banca.", image: "https://img.youtube.com/vi/2_T3N8vN3S8/mqdefault.jpg" },
  { name: "Press Militar de Pie", tag: "Hombros", category: "Empuje", youtubeId: "2yjwXTZQDDI", desc: "Empuje vertical con barra. Construye la estabilidad escapular y fuerza general en hombros y tríceps.", image: "https://img.youtube.com/vi/2yjwXTZQDDI/mqdefault.jpg" },
  { name: "Fondos en Paralelas con Lastre", tag: "Tríceps / Pecho", category: "Empuje", youtubeId: "c3ZGl4pA11c", desc: "Constructor masivo de fuerza de empuje para tríceps y pectoral inferior.", image: "https://img.youtube.com/vi/c3ZGl4pA11c/mqdefault.jpg" },
  { name: "Press Francés con Mancuernas en Banco Inclinado", tag: "Tríceps", category: "Empuje", youtubeId: "b_N4O_Z0f4A", desc: "Enfoque en la cabeza larga del tríceps bajo estiramiento. Previene lesiones en codos.", image: "https://img.youtube.com/vi/b_N4O_Z0f4A/mqdefault.jpg" },
  { name: "Sentadilla con Pausa", tag: "Sentadilla", category: "Sentadilla", youtubeId: "0U9pW7f3t1A", desc: "Pausa de 2-3 segundos en el fondo del squat. Elimina el reflejo miotático y refuerza la posición corporal.", image: "https://img.youtube.com/vi/0U9pW7f3t1A/mqdefault.jpg" },
  { name: "Sentadilla Tempo (3-2-1)", tag: "Sentadilla", category: "Sentadilla", youtubeId: "40I715Z9XN8", desc: "Bajada controlada en 3s, pausa de 2s y ascenso. Perfecciona el patrón motor y el control de la trayectoria.", image: "https://img.youtube.com/vi/40I715Z9XN8/mqdefault.jpg" },
  { name: "Sentadilla Pin Squat", tag: "Sentadilla", category: "Sentadilla", youtubeId: "S2pE8-B2A8A", desc: "Apoyo de la barra en pines a la altura del paralelo. Ideal para aprender a salir sin impulso miotático.", image: "https://img.youtube.com/vi/S2pE8-B2A8A/mqdefault.jpg" },
  { name: "Sentadilla Frontal", tag: "Sentadilla", category: "Sentadilla", youtubeId: "v-mQm_dro5k", desc: "Énfasis masivo en cuádriceps y fuerza en la extensión torácica del core.", image: "https://img.youtube.com/vi/v-mQm_dro5k/mqdefault.jpg" },
  { name: "Sentadilla Búlgara", tag: "Unilateral", category: "Pierna", youtubeId: "2C-uNgKwPLE", desc: "Trabajo unilateral para corregir asimetrías de fuerza en cuádriceps y estabilidad de cadera.", image: "https://img.youtube.com/vi/2C-uNgKwPLE/mqdefault.jpg" },
  { name: "Prensa de Piernas Inclinada", tag: "Cuádriceps", category: "Pierna", youtubeId: "IZxyjWCyVEI", desc: "Volumen hipertrófico de cuádriceps sin fatiga axial en la columna vertebral.", image: "https://img.youtube.com/vi/IZxyjWCyVEI/mqdefault.jpg" },
  { name: "Extensiones de Cuádriceps", tag: "Cuádriceps", category: "Pierna", youtubeId: "YyvSfVjQeL0", desc: "Aislamiento del recto femoral. Excelente para el trabajo de volumen accesorio de alta repetición.", image: "https://img.youtube.com/vi/YyvSfVjQeL0/mqdefault.jpg" },
  { name: "Peso Muerto Déficit (2-5 cm)", tag: "Peso Muerto", category: "Peso Muerto", youtubeId: "kYf_I58S_yM", desc: "Aumenta el rango de movimiento. Diseñado para atletas con problemas para despegar la barra del suelo.", image: "https://img.youtube.com/vi/kYf_I58S_yM/mqdefault.jpg" },
  { name: "Peso Muerto Pausa en Espinilla", tag: "Peso Muerto", category: "Peso Muerto", youtubeId: "XG9B3t-J4rU", desc: "Pausa justo al despegar el disco del suelo. Asegura que la cadera no se eleve antes de tiempo.", image: "https://img.youtube.com/vi/XG9B3t-J4rU/mqdefault.jpg" },
  { name: "Peso Muerto Block / Rack Pulls", tag: "Peso Muerto", category: "Peso Muerto", youtubeId: "09C4K9I0f5s", desc: "Salida elevada desde bloques. Permite sobrecargar la fase de bloqueo e hipertrofiar la espalda alta.", image: "https://img.youtube.com/vi/09C4K9I0f5s/mqdefault.jpg" },
  { name: "Peso Muerto Rumano (RDL)", tag: "Cadena Posterior", category: "Peso Muerto", youtubeId: "JCXUYuzwnrM", desc: "Enfoque en bisagra de cadera, estiramiento de isquiotibiales y fortalecimiento del glúteo mayor.", image: "https://img.youtube.com/vi/JCXUYuzwnrM/mqdefault.jpg" },
  { name: "Good Mornings (Buenos Días)", tag: "Cadena Posterior", category: "Pierna", youtubeId: "vKPGe8OJ5bU", desc: "Fortalece erectores espinales, zona lumbar e isquiotibiales mediante rotación sobre cadera.", image: "https://img.youtube.com/vi/vKPGe8OJ5bU/mqdefault.jpg" },
  { name: "Hip Thrust con Barra", tag: "Glúteos", category: "Pierna", youtubeId: "LM8XHLYDgeE", desc: "Máxima activación del glúteo para mejorar la potencia de bloqueo terminal en Peso Muerto.", image: "https://img.youtube.com/vi/LM8XHLYDgeE/mqdefault.jpg" },
  { name: "Curl Femoral de Pie / Acostado", tag: "Isquiotibiales", category: "Pierna", youtubeId: "1Tq3QdYUuHs", desc: "Aislamiento de la flexión de rodilla para equilibrar la articulación frente a la fuerza del cuádriceps.", image: "https://img.youtube.com/vi/1Tq3QdYUuHs/mqdefault.jpg" },
  { name: "Remo Seal / Remo en Banco", tag: "Espalda", category: "Espalda", youtubeId: "W94a-A9K4s0", desc: "Remo con pecho apoyado. Construye una espalda densa sin cargar la zona lumbar.", image: "https://img.youtube.com/vi/W94a-A9K4s0/mqdefault.jpg" },
  { name: "Remo Pendlay", tag: "Espalda", category: "Espalda", youtubeId: "ZlRrIsoDpfY", desc: "Remo estricto con barra desde el suelo en cada repetición. Desarrolla potencia explosiva en dorsal.", image: "https://img.youtube.com/vi/ZlRrIsoDpfY/mqdefault.jpg" },
  { name: "Dominadas con Lastre", tag: "Tracción Vertical", category: "Espalda", youtubeId: "hu3Eskm33Xk", desc: "Constructor por excelencia de dorsal ancho y estabilidad en la escápula.", image: "https://img.youtube.com/vi/hu3Eskm33Xk/mqdefault.jpg" },
  { name: "Jalón al Pecho Agarre Neutro", tag: "Tracción Vertical", category: "Espalda", youtubeId: "CAwf7n6Luuc", desc: "Permite acumular volumen de tracción vertical sin sobrecargar las muñecas o hombros.", image: "https://img.youtube.com/vi/CAwf7n6Luuc/mqdefault.jpg" },
  { name: "Face Pulls con Polea", tag: "Salud del Hombro", category: "Espalda", youtubeId: "0Po47vvj9g4", desc: "Fortalecimiento de deltoides posterior y rotadores externos. Indispensable para la salud del manguito rotador.", image: "https://img.youtube.com/vi/0Po47vvj9g4/mqdefault.jpg" },
  { name: "Paseo del Granjero (Farmer Walks)", tag: "Grip / Core", category: "Core", youtubeId: "Fkzk_Jgl0dI", desc: "Sostén dinámico de carga para mejorar la fuerza de agarre y la estabilidad anti-lateral del core.", image: "https://img.youtube.com/vi/Fkzk_Jgl0dI/mqdefault.jpg" },
  { name: "Ab-Wheel Rollout (Rueda Abdominal)", tag: "Core Anti-Extensión", category: "Core", youtubeId: "rqiTPdK2_C8", desc: "Fortalecimiento de la pared abdominal frente a fuerzas de extensión. Protege la columna en squats pesados.", image: "https://img.youtube.com/vi/rqiTPdK2_C8/mqdefault.jpg" },
  { name: "Planchas Copenhague", tag: "Aductores / Core", category: "Core", youtubeId: "z-24L0sY_Y4", desc: "Aislamiento y fortalecimiento de aductores para evitar lesiones en la ingle durante el Squat Sumo o Convencional.", image: "https://img.youtube.com/vi/z-24L0sY_Y4/mqdefault.jpg" }
];
