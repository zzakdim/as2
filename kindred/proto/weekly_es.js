// Spanish weekly trip themes (same ids and order as weekly.js, so a week has the same theme in
// every language). Written for Spanish, not translated.
(function (root) {
  const c = (id, name, words, extra = {}) => ({ id, name, words, ...extra });
  const THEMES = [
    { id: 'sports', name: 'Día de deportes', cats: [
      c('pelota', 'Deportes de pelota', ['fútbol', 'tenis', 'baloncesto', 'voleibol', 'balonmano', 'béisbol', 'golf', 'rugby', 'pádel', 'pelota vasca']),
      c('atletismo', 'Atletismo', ['velocidad', 'vallas', 'salto de longitud', 'salto de altura', 'pértiga', 'jabalina', 'disco', 'peso', 'relevos', 'maratón']),
      c('piscina', 'En la piscina', ['corchera', 'gafas', 'gorro', 'trampolín', 'tabla', 'socorrista', 'vestuario', 'chanclas', 'toalla', 'cronómetro']),
      c('equipo', 'Equipo deportivo', ['raqueta', 'bate', 'casco', 'espinilleras', 'silbato', 'guantes', 'red', 'portería', 'canasta', 'balón']),
      c('marciales', 'Artes marciales', ['kárate', 'judo', 'taekwondo', 'kung fu', 'aikido', 'jiu-jitsu', 'kendo', 'sumo', 'capoeira', 'kickboxing'], { hard: true }),
      c('invierno', 'Deportes de invierno', ['esquí', 'curling', 'luge', 'bobsleigh', 'biatlón', 'snowboard', 'hockey sobre hielo', 'patinaje', 'salto de esquí', 'skeleton']),
      c('marcador', 'Palabras del marcador', ['gol', 'canasta triple', 'ace', 'birdie', 'touchdown', 'jonrón', 'empate', 'prórroga', 'penalti', 'set'], { hard: true }),
      c('banda', 'En la banda', ['entrenador', 'árbitro', 'mascota', 'animadora', 'suplente', 'fisio', 'juez de línea', 'marcador', 'banquillo', 'aficionado']),
    ] },
    { id: 'pizza', name: 'Noche italiana', cats: [
      c('ingredientes', 'Para la pizza', ['pepperoni', 'champiñón', 'aceituna', 'anchoa', 'piña', 'jamón', 'cebolla', 'jalapeño', 'maíz', 'alcachofa']),
      c('pasta', 'Pastas', ['espaguetis', 'macarrones', 'tallarines', 'lasaña', 'ravioli', 'fideos', 'penne', 'fusilli', 'canelones', 'ñoquis']),
      c('quesos', 'Quesos italianos', ['mozzarella', 'parmesano', 'ricota', 'gorgonzola', 'mascarpone', 'pecorino', 'provolone', 'burrata', 'fontina', 'taleggio'], { hard: true }),
      c('postres', 'Postres italianos', ['tiramisú', 'helado', 'cannoli', 'panna cotta', 'biscotti', 'affogato', 'zabaione', 'panettone', 'cassata', 'semifreddo']),
      c('aderezos', 'Hierbas y aliños', ['orégano', 'albahaca', 'ajo', 'romero', 'tomillo', 'guindilla', 'pimienta negra', 'sal gorda', 'aceite de oliva', 'perejil']),
      c('ciudades', 'Ciudades italianas', ['Roma', 'Venecia', 'Florencia', 'Milán', 'Nápoles', 'Turín', 'Bolonia', 'Verona', 'Pisa', 'Génova']),
      c('pizzeria', 'En la pizzería', ['horno de leña', 'pala', 'masa', 'borde', 'porción', 'carta', 'caja', 'reparto', 'cortapizzas', 'delantal']),
      c('cafes', 'Cafés italianos', ['espresso', 'capuchino', 'latte', 'macchiato', 'moca', 'ristretto', 'lungo', 'corretto', 'doppio', 'marocchino'], { hard: true }),
    ] },
    { id: 'movies', name: 'Noche de cine', cats: [
      c('generos', 'Géneros de cine', ['comedia', 'terror', 'acción', 'drama', 'western', 'animación', 'musical', 'suspense', 'documental', 'ciencia ficción']),
      c('sala', 'En el cine', ['pantalla', 'butaca', 'palomitas', 'entrada', 'taquilla', 'proyector', 'pasillo', 'refresco', 'tráiler', 'créditos']),
      c('rodaje', 'En el rodaje', ['claqueta', 'cámara', 'micrófono', 'guion', 'director', 'doble', 'maquillaje', 'decorado', 'toma', 'corten']),
      c('directores', 'Directores', ['Almodóvar', 'Buñuel', 'Del Toro', 'Cuarón', 'Iñárritu', 'Amenábar', 'Spielberg', 'Hitchcock', 'Kubrick', 'Tarantino'], { hard: true }),
      c('premios', 'Premios de cine', ['Óscar', 'Goya', 'Ariel', 'Palma de Oro', 'León de Oro', 'Oso de Oro', 'Concha de Oro', 'Globo de Oro', 'BAFTA', 'César'], { hard: true }),
      c('monstruos', 'Monstruos de película', ['vampiro', 'zombi', 'hombre lobo', 'momia', 'fantasma', 'King Kong', 'Godzilla', 'alienígena', 'bruja', 'Frankenstein']),
      c('golosinas', 'Para picar', ['regaliz', 'nachos', 'gominolas', 'chocolatina', 'pipas', 'cacahuetes', 'perrito caliente', 'chicles', 'caramelos', 'galletas']),
      c('animadas', 'Películas animadas', ['Coco', 'Encanto', 'Toy Story', 'Shrek', 'Frozen', 'Up', 'Buscando a Nemo', 'El rey león', 'Aladdín', 'Ratatouille']),
    ] },
    { id: 'roadtrip', name: 'De viaje en coche', cats: [
      c('coche', 'Partes del coche', ['volante', 'freno', 'rueda', 'maletero', 'capó', 'retrovisor', 'cinturón', 'parabrisas', 'motor', 'claxon']),
      c('carretera', 'En la carretera', ['peaje', 'rotonda', 'gasolinera', 'semáforo', 'curva', 'túnel', 'puente', 'atasco', 'carril', 'señal']),
      c('juegos', 'Juegos en el coche', ['veo veo', 'adivinanzas', 'trabalenguas', 'cantar', 'palabras encadenadas', 'matrículas', 'piedra papel tijera', 'quién soy', 'el ahorcado', 'contar vacas']),
      c('mochila', 'Para el viaje', ['mapa', 'gafas de sol', 'agua', 'cargador', 'almohada', 'manta', 'bocadillos', 'música', 'botiquín', 'linterna']),
      c('vehiculos', 'Vehículos', ['camión', 'furgoneta', 'moto', 'autobús', 'caravana', 'tractor', 'taxi', 'ambulancia', 'bicicleta', 'grúa']),
      c('rutas', 'Rutas famosas', ['Ruta 66', 'Camino de Santiago', 'Panamericana', 'Ruta de la Seda', 'Ruta Maya', 'Carretera Austral', 'Ruta del Quijote', 'Costa Brava', 'Ruta del Sol', 'Vía de la Plata'], { hard: true }),
      c('paisajes', 'Paisajes', ['desierto', 'montaña', 'playa', 'bosque', 'llanura', 'lago', 'valle', 'acantilado', 'pradera', 'selva']),
      c('motor', 'Palabras de taller', ['aceite', 'batería', 'bujía', 'embrague', 'radiador', 'neumático', 'tubo de escape', 'filtro', 'correa', 'pistón'], { hard: true }),
    ] },
    { id: 'rainyday', name: 'Día de lluvia en casa', cats: [
      c('juegosmesa', 'Juegos de mesa', ['parchís', 'oca', 'dominó', 'damas', 'ajedrez', 'Monopoly', 'Scrabble', 'puzle', 'Cluedo', 'Uno']),
      c('lluvia', 'Para la lluvia', ['paraguas', 'chubasquero', 'botas de agua', 'charco', 'gota', 'trueno', 'relámpago', 'arcoíris', 'nube', 'goteo']),
      c('manualidades', 'Manualidades', ['tijeras', 'pegamento', 'cartulina', 'purpurina', 'plastilina', 'pinturas', 'pompones', 'papel maché', 'origami', 'acuarelas']),
      c('cocinar', 'Para hornear', ['harina', 'huevos', 'azúcar', 'mantequilla', 'molde', 'batidora', 'horno', 'bizcocho', 'galletas', 'magdalenas']),
      c('sofa', 'En el sofá', ['manta', 'cojín', 'mando', 'película', 'serie', 'siesta', 'libro', 'chocolate', 'pijama', 'zapatillas']),
      c('nubes', 'Tipos de nube', ['cúmulo', 'estrato', 'cirro', 'nimbo', 'cumulonimbo', 'altocúmulo', 'cirrostrato', 'nimbostrato', 'estratocúmulo', 'lenticular'], { hard: true }),
      c('casa', 'Por la casa', ['cocina', 'salón', 'dormitorio', 'baño', 'pasillo', 'desván', 'sótano', 'balcón', 'terraza', 'garaje']),
      c('novelas', 'Novelas famosas', ['Don Quijote', 'Rayuela', 'Pedro Páramo', 'La Regenta', 'Niebla', 'Marianela', 'Ficciones', 'Platero y yo', 'La colmena', 'El túnel'], { hard: true }),
    ] },
    { id: 'camping', name: 'Fin de semana de acampada', cats: [
      c('equipo', 'Equipo de acampada', ['tienda', 'saco de dormir', 'linterna', 'brújula', 'mochila', 'cantimplora', 'hornillo', 'esterilla', 'navaja', 'piquetas']),
      c('fogata', 'Alrededor de la hoguera', ['leña', 'chispas', 'malvaviscos', 'historias', 'guitarra', 'canciones', 'brasas', 'humo', 'salchichas', 'mantas']),
      c('animales', 'Animales del bosque', ['oso', 'lobo', 'zorro', 'ciervo', 'jabalí', 'ardilla', 'búho', 'tejón', 'erizo', 'mapache']),
      c('arboles', 'Árboles', ['pino', 'roble', 'abeto', 'haya', 'abedul', 'sauce', 'castaño', 'nogal', 'arce', 'cedro']),
      c('excursion', 'De excursión', ['sendero', 'mapa', 'cumbre', 'cascada', 'mirador', 'bastón', 'mochila de día', 'cantimplora de agua', 'prismáticos', 'refugio']),
      c('nudos', 'Nudos', ['as de guía', 'ballestrinque', 'nudo llano', 'ocho', 'corredizo', 'margarita', 'nudo de pescador', 'vuelta de escota', 'cote', 'nudo plano'], { hard: true }),
      c('bichos', 'Bichos', ['mosquito', 'hormiga', 'araña', 'luciérnaga', 'grillo', 'escarabajo', 'garrapata', 'polilla', 'avispa', 'mariquita']),
      c('estrellas', 'En el cielo nocturno', ['Luna', 'Vía Láctea', 'estrella fugaz', 'Osa Mayor', 'Orión', 'Polar', 'Venus', 'satélite', 'cometa', 'Casiopea'], { hard: true }),
    ] },
    { id: 'wedding', name: 'Temporada de bodas', cats: [
      c('boda', 'En la boda', ['novia', 'novio', 'anillos', 'velo', 'ramo', 'padrino', 'madrina', 'arras', 'tarta', 'brindis']),
      c('banquete', 'El banquete', ['entrante', 'primer plato', 'segundo', 'postre', 'cava', 'mesa', 'centro de mesa', 'invitados', 'menú', 'camareros']),
      c('baile', 'Bailes de boda', ['vals', 'salsa', 'bachata', 'merengue', 'cumbia', 'pasodoble', 'rumba', 'conga', 'twist', 'sevillanas']),
      c('flores', 'Flores', ['rosa', 'peonía', 'lirio', 'tulipán', 'orquídea', 'gardenia', 'azucena', 'margarita', 'hortensia', 'clavel']),
      c('vestir', 'De etiqueta', ['traje', 'corbata', 'pajarita', 'chaleco', 'tacones', 'tocado', 'pamela', 'gemelos', 'chal', 'vestido largo']),
      c('aniversarios', 'Bodas de aniversario', ['papel', 'algodón', 'cuero', 'madera', 'estaño', 'cristal', 'porcelana', 'plata', 'perla', 'oro'], { hard: true }),
      c('viaje', 'Luna de miel', ['maleta', 'pasaporte', 'hotel', 'playa', 'crucero', 'isla', 'pasaje', 'cena romántica', 'atardecer', 'fotos']),
      c('piedras', 'Piedras de anillo', ['diamante', 'zafiro', 'rubí', 'esmeralda', 'ópalo', 'topacio', 'amatista', 'aguamarina', 'granate', 'turmalina'], { hard: true }),
    ] },
    { id: 'world', name: 'La vuelta al mundo', cats: [
      c('paises', 'Países', ['México', 'Argentina', 'Colombia', 'España', 'Japón', 'Kenia', 'India', 'Egipto', 'Noruega', 'Australia']),
      c('capitales', 'Capitales', ['Tokio', 'París', 'Londres', 'Berlín', 'Roma', 'Lima', 'Bogotá', 'El Cairo', 'Nairobi', 'Canberra'], { hard: true }),
      c('monumentos', 'Monumentos', ['Machu Picchu', 'Alhambra', 'Chichén Itzá', 'Torre Eiffel', 'Coliseo', 'Taj Mahal', 'Gran Muralla', 'Big Ben', 'Sagrada Familia', 'Petra']),
      c('platos', 'Platos del mundo', ['paella', 'sushi', 'tacos', 'ceviche', 'curry', 'cuscús', 'pizza', 'hamburguesa', 'empanadas', 'ramen']),
      c('idiomas', 'Idiomas', ['inglés', 'chino', 'árabe', 'hindi', 'ruso', 'japonés', 'portugués', 'francés', 'alemán', 'suajili']),
      c('oceanos', 'Mares y océanos', ['Atlántico', 'Pacífico', 'Índico', 'Ártico', 'Mediterráneo', 'Caribe', 'Cantábrico', 'Mar Rojo', 'Mar Negro', 'Báltico'], { hard: true }),
      c('transporte', 'Para viajar', ['avión', 'tren', 'barco', 'autobús', 'metro', 'taxi', 'bicicleta', 'tranvía', 'teleférico', 'globo']),
      c('desiertos', 'Desiertos', ['Sahara', 'Atacama', 'Gobi', 'Kalahari', 'Sonora', 'Namib', 'Mojave', 'Tabernas', 'Patagonia', 'Arábigo'], { hard: true }),
    ] },
    { id: 'gardenparty', name: 'Fiesta en el jardín', cats: [
      c('merienda', 'La merienda', ['sándwich', 'tarta', 'canapés', 'galletas', 'empanadillas', 'brochetas', 'ensalada', 'fresas', 'tortitas', 'bizcocho']),
      c('jardin', 'En el jardín', ['césped', 'seto', 'banco', 'columpio', 'fuente', 'farolillo', 'pérgola', 'hamaca', 'parterre', 'sombrilla']),
      c('flores', 'Flores', ['rosa', 'margarita', 'girasol', 'clavel', 'geranio', 'buganvilla', 'lavanda', 'jazmín', 'violeta', 'petunia']),
      c('juegos', 'Juegos al aire libre', ['petanca', 'croquet', 'comba', 'rayuela', 'escondite', 'pilla pilla', 'carrera de sacos', 'frisbi', 'bádminton', 'tirar de la cuerda']),
      c('bebidas', 'Para beber', ['limonada', 'horchata', 'agua de jamaica', 'tinto de verano', 'sangría', 'zumo', 'té helado', 'granizado', 'refresco', 'agua fresca']),
      c('insectos', 'Visitas del jardín', ['abeja', 'mariposa', 'mariquita', 'libélula', 'saltamontes', 'hormiga', 'caracol', 'avispa', 'colibrí', 'grillo']),
      c('frutas', 'Frutas de verano', ['sandía', 'melón', 'melocotón', 'cereza', 'ciruela', 'albaricoque', 'nectarina', 'higo', 'uva', 'frambuesa']),
      c('hierbas', 'Plantas aromáticas', ['romero', 'tomillo', 'albahaca', 'hierbabuena', 'salvia', 'orégano', 'laurel', 'melisa', 'estragón', 'cebollino'], { hard: true }),
    ] },
    { id: 'festival', name: 'Festival de música', cats: [
      c('instrumentos', 'Instrumentos', ['guitarra', 'bajo', 'batería', 'teclado', 'trompeta', 'saxofón', 'violín', 'acordeón', 'armónica', 'ukelele']),
      c('estilos', 'Estilos de música', ['rock', 'pop', 'jazz', 'reguetón', 'flamenco', 'salsa', 'tango', 'rap', 'cumbia', 'bolero']),
      c('escenario', 'En el escenario', ['micrófono', 'amplificador', 'altavoz', 'focos', 'atril', 'púa', 'setlist', 'cables', 'monitor', 'humo']),
      c('acampar', 'En el festival', ['pulsera', 'tienda', 'botas', 'chubasquero', 'cola', 'bandera', 'confeti', 'gorra', 'riñonera', 'protector solar']),
      c('cantantes', 'Cantantes en español', ['Shakira', 'Rosalía', 'Juanes', 'Bad Bunny', 'Celia Cruz', 'Camilo Sesto', 'Mercedes Sosa', 'Alejandro Sanz', 'Selena', 'Luis Miguel'], { hard: true }),
      c('notas', 'Notas musicales', ['do', 're', 'mi', 'fa', 'sol', 'la', 'si', 'sostenido', 'bemol', 'silencio']),
      c('folclore', 'Instrumentos tradicionales', ['charango', 'quena', 'bandoneón', 'cajón', 'güiro', 'marimba', 'castañuelas', 'gaita', 'bombo', 'zampoña'], { hard: true }),
      c('comida', 'Puestos de comida', ['hamburguesa', 'perrito', 'pizza', 'tacos', 'patatas', 'kebab', 'gofre', 'crepe', 'churros', 'arepa']),
    ] },
    { id: 'school', name: 'Vuelta al cole', cats: [
      c('estuche', 'En el estuche', ['lápiz', 'goma', 'sacapuntas', 'regla', 'bolígrafo', 'rotulador', 'compás', 'tijeras', 'pegamento', 'subrayador']),
      c('asignaturas', 'Asignaturas', ['matemáticas', 'lengua', 'historia', 'geografía', 'ciencias', 'música', 'plástica', 'inglés', 'educación física', 'química']),
      c('clase', 'En la clase', ['pizarra', 'pupitre', 'tiza', 'borrador', 'mapa', 'globo terráqueo', 'estantería', 'perchero', 'proyector', 'papelera']),
      c('recreo', 'En el recreo', ['comba', 'canicas', 'rayuela', 'pilla pilla', 'escondite', 'balón', 'columpio', 'tobogán', 'bocadillo', 'cromos']),
      c('formas', 'Formas', ['círculo', 'cuadrado', 'triángulo', 'rectángulo', 'rombo', 'óvalo', 'pentágono', 'hexágono', 'estrella', 'trapecio']),
      c('elementos', 'Elementos químicos', ['oxígeno', 'hidrógeno', 'carbono', 'hierro', 'oro', 'plata', 'cobre', 'helio', 'sodio', 'calcio'], { hard: true }),
      c('gente', 'En el colegio', ['maestra', 'director', 'conserje', 'alumno', 'cocinera', 'bibliotecaria', 'enfermera', 'tutor', 'monitor', 'delegado']),
      c('gramatica', 'Gramática', ['sustantivo', 'verbo', 'adjetivo', 'adverbio', 'pronombre', 'preposición', 'artículo', 'sujeto', 'predicado', 'conjunción'], { hard: true }),
    ] },
    { id: 'petshow', name: 'Concurso de mascotas', cats: [
      c('perros', 'Razas de perro', ['caniche', 'beagle', 'labrador', 'salchicha', 'collie', 'carlino', 'chihuahua', 'husky', 'galgo', 'bóxer']),
      c('gatos', 'Razas de gato', ['siamés', 'persa', 'maine coon', 'esfinge', 'bengalí', 'ragdoll', 'birmano', 'angora', 'abisinio', 'azul ruso'], { hard: true }),
      c('cosas', 'Para la mascota', ['correa', 'collar', 'pienso', 'arenero', 'rascador', 'pelota', 'pecera', 'jaula', 'cama', 'cepillo']),
      c('pequenas', 'Mascotas pequeñas', ['hámster', 'jerbo', 'cobaya', 'hurón', 'ratón', 'chinchilla', 'conejo', 'erizo', 'tortuga', 'degú']),
      c('nombres', 'Nombres de mascota', ['Luna', 'Toby', 'Coco', 'Lola', 'Rocky', 'Nala', 'Bruno', 'Kira', 'Simba', 'Canela']),
      c('trucos', 'Trucos', ['siéntate', 'quieto', 'rueda', 'trae', 'dame la pata', 'hazte el muerto', 'gira', 'saluda', 'salta', 'junto']),
      c('granja', 'Animales de granja', ['vaca', 'oveja', 'cabra', 'cerdo', 'caballo', 'burro', 'gallina', 'pato', 'llama', 'alpaca']),
      c('pajaros', 'Pájaros de jaula', ['loro', 'periquito', 'canario', 'ninfa', 'agapornis', 'cacatúa', 'guacamayo', 'diamante mandarín', 'cotorra', 'jilguero'], { hard: true }),
    ] },
  ];
  for (const t of THEMES) for (const k of t.cats) for (const o of k.clash || []) {
    const other = t.cats.find((x) => x.id === o);
    if (other && !(other.clash || []).includes(k.id)) other.clash = [...(other.clash || []), k.id];
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = THEMES;
  else {
    root.WEEKLY_THEMES_ES = THEMES;
    if (root.I18n && root.I18n.lang() === 'es') root.KINDRED_WEEKLY_THEMES = THEMES; // weekly.js uses these
  }
})(typeof window !== 'undefined' ? window : globalThis);
