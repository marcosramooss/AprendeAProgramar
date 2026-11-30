/**
 * Autocompletado de Java al estilo de Eclipse para el editor (CodeMirror 6).
 *
 * - Al escribir "." se muestran los miembros del objeto o clase (String, ArrayList,
 *   System.out, Math, clases del propio alumno...).
 * - Ctrl+Espacio muestra variables, métodos y clases declarados, palabras clave,
 *   clases de la biblioteca estándar y plantillas (sysout, main, fori, foreach...).
 * - Al elegir una clase de java.util o java.io se añade su import si falta.
 *
 * Todo se calcula con expresiones regulares sobre el código: no es un compilador,
 * pero cubre lo que se escribe en el temario.
 */
import {
  snippet,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import type { EditorView } from '@codemirror/view';

// ---------------------------------------------------------------------------
// Tablas de la biblioteca estándar
// ---------------------------------------------------------------------------

export interface Member {
  name: string;
  kind: 'method' | 'field';
  /** Parámetros como en la firma: "int beginIndex, int endIndex". */
  params?: string;
  /** Tipo devuelto (método) o tipo del campo. */
  type: string;
  info?: string;
  isStatic?: boolean;
  /** Plantilla de inserción propia (si no, se generan placeholders con los parámetros). */
  insert?: string;
}

const m = (name: string, params: string, type: string, info?: string, extra: Partial<Member> = {}): Member => ({
  name,
  kind: 'method',
  params,
  type,
  info,
  ...extra,
});
const sm = (name: string, params: string, type: string, info?: string, extra: Partial<Member> = {}): Member =>
  m(name, params, type, info, { isStatic: true, ...extra });
const f = (name: string, type: string, info?: string, isStatic = false): Member => ({ name, kind: 'field', type, info, isStatic });

const OBJECT: Member[] = [
  m('equals', 'Object obj', 'boolean', 'Compara si dos objetos son iguales.'),
  m('hashCode', '', 'int', 'Código hash del objeto.'),
  m('toString', '', 'String', 'Representación en texto del objeto.'),
  m('getClass', '', 'Class<?>', 'Clase del objeto en tiempo de ejecución.'),
];

const PRINT_STREAM: Member[] = [
  m('println', 'Object x', 'void', 'Escribe el valor y salta de línea.', { insert: 'println(${})' }),
  m('print', 'Object x', 'void', 'Escribe el valor sin saltar de línea.', { insert: 'print(${})' }),
  m('printf', 'String format, Object... args', 'PrintStream', 'Escribe con formato: %d entero, %.2f decimal, %s texto, %n salto.'),
];

const STRING: Member[] = [
  m('length', '', 'int', 'Número de caracteres.'),
  m('charAt', 'int index', 'char', 'Carácter en la posición indicada (empieza en 0).'),
  m('substring', 'int beginIndex', 'String', 'Texto desde la posición indicada hasta el final.'),
  m('substring', 'int beginIndex, int endIndex', 'String', 'Texto entre dos posiciones (la final no se incluye).'),
  m('indexOf', 'String str', 'int', 'Primera posición del texto buscado, o -1.'),
  m('lastIndexOf', 'String str', 'int', 'Última posición del texto buscado, o -1.'),
  m('contains', 'CharSequence s', 'boolean', '¿Contiene el texto indicado?'),
  m('equals', 'Object anObject', 'boolean', 'Compara el contenido de dos textos.'),
  m('equalsIgnoreCase', 'String anotherString', 'boolean', 'Compara sin distinguir mayúsculas.'),
  m('compareTo', 'String anotherString', 'int', 'Orden alfabético: <0, 0 o >0.'),
  m('compareToIgnoreCase', 'String str', 'int', 'Orden alfabético sin distinguir mayúsculas.'),
  m('toUpperCase', '', 'String', 'Copia en mayúsculas.'),
  m('toLowerCase', '', 'String', 'Copia en minúsculas.'),
  m('trim', '', 'String', 'Quita los espacios del principio y del final.'),
  m('strip', '', 'String', 'Quita los espacios (también Unicode) de los extremos.'),
  m('isEmpty', '', 'boolean', '¿Tiene longitud 0?'),
  m('isBlank', '', 'boolean', '¿Está vacío o solo tiene espacios?'),
  m('split', 'String regex', 'String[]', 'Divide el texto por el separador.'),
  m('replace', 'CharSequence target, CharSequence replacement', 'String', 'Sustituye todas las apariciones.'),
  m('startsWith', 'String prefix', 'boolean', '¿Empieza por el texto indicado?'),
  m('endsWith', 'String suffix', 'boolean', '¿Termina por el texto indicado?'),
  m('toCharArray', '', 'char[]', 'Array con los caracteres.'),
  m('repeat', 'int count', 'String', 'Repite el texto n veces.'),
  m('matches', 'String regex', 'boolean', '¿Encaja con la expresión regular?'),
  m('concat', 'String str', 'String', 'Une otro texto al final.'),
  m('hashCode', '', 'int'),
  m('toString', '', 'String'),
  sm('valueOf', 'Object obj', 'String', 'Convierte cualquier valor en texto.'),
  sm('format', 'String format, Object... args', 'String', 'Texto con formato, como printf.'),
  sm('join', 'CharSequence delimiter, CharSequence... elements', 'String', 'Une varios textos con un separador.'),
];

const STRING_BUILDER: Member[] = [
  m('append', 'Object obj', 'StringBuilder', 'Añade al final.'),
  m('insert', 'int offset, Object obj', 'StringBuilder', 'Inserta en la posición indicada.'),
  m('reverse', '', 'StringBuilder', 'Invierte el texto.'),
  m('toString', '', 'String', 'Convierte en String.'),
  m('length', '', 'int', 'Número de caracteres.'),
  m('charAt', 'int index', 'char', 'Carácter en la posición indicada.'),
  m('setCharAt', 'int index, char ch', 'void', 'Cambia el carácter de una posición.'),
  m('deleteCharAt', 'int index', 'StringBuilder', 'Borra el carácter de una posición.'),
  m('delete', 'int start, int end', 'StringBuilder', 'Borra un tramo de texto.'),
  m('indexOf', 'String str', 'int', 'Primera posición del texto buscado, o -1.'),
  m('replace', 'int start, int end, String str', 'StringBuilder', 'Sustituye un tramo de texto.'),
];

const LIST: Member[] = [
  m('add', 'E e', 'boolean', 'Añade al final de la lista.'),
  m('add', 'int index, E element', 'void', 'Inserta en la posición indicada.'),
  m('get', 'int index', 'E', 'Elemento de la posición indicada.'),
  m('set', 'int index, E element', 'E', 'Cambia el elemento de una posición.'),
  m('remove', 'int index', 'E', 'Quita el elemento de una posición.'),
  m('remove', 'Object o', 'boolean', 'Quita la primera aparición del objeto.'),
  m('size', '', 'int', 'Número de elementos.'),
  m('isEmpty', '', 'boolean', '¿No tiene elementos?'),
  m('contains', 'Object o', 'boolean', '¿Contiene el elemento?'),
  m('indexOf', 'Object o', 'int', 'Posición del elemento, o -1.'),
  m('clear', '', 'void', 'Vacía la lista.'),
  m('addAll', 'Collection<? extends E> c', 'boolean', 'Añade todos los elementos de otra colección.'),
  m('sort', 'Comparator<? super E> c', 'void', 'Ordena la lista (null = orden natural).'),
  m('forEach', 'Consumer<? super E> action', 'void', 'Recorre la lista con una lambda.'),
  m('toArray', '', 'Object[]', 'Copia los elementos en un array.'),
  m('iterator', '', 'Iterator<E>', 'Iterador para recorrer y borrar.'),
  m('subList', 'int fromIndex, int toIndex', 'List<E>', 'Vista de un tramo de la lista.'),
];

const LINKED_LIST: Member[] = [
  ...LIST,
  m('addFirst', 'E e', 'void', 'Añade al principio.'),
  m('addLast', 'E e', 'void', 'Añade al final.'),
  m('getFirst', '', 'E', 'Primer elemento.'),
  m('getLast', '', 'E', 'Último elemento.'),
  m('removeFirst', '', 'E', 'Quita el primer elemento.'),
  m('removeLast', '', 'E', 'Quita el último elemento.'),
];

const SET: Member[] = [
  m('add', 'E e', 'boolean', 'Añade el elemento si no estaba.'),
  m('remove', 'Object o', 'boolean', 'Quita el elemento.'),
  m('contains', 'Object o', 'boolean', '¿Contiene el elemento?'),
  m('size', '', 'int', 'Número de elementos.'),
  m('isEmpty', '', 'boolean', '¿No tiene elementos?'),
  m('clear', '', 'void', 'Vacía el conjunto.'),
  m('addAll', 'Collection<? extends E> c', 'boolean', 'Añade todos los elementos de otra colección.'),
  m('iterator', '', 'Iterator<E>', 'Iterador para recorrer el conjunto.'),
  m('forEach', 'Consumer<? super E> action', 'void', 'Recorre con una lambda.'),
];

const MAP: Member[] = [
  m('put', 'K key, V value', 'V', 'Guarda el valor asociado a la clave.'),
  m('get', 'Object key', 'V', 'Valor asociado a la clave, o null.'),
  m('getOrDefault', 'Object key, V defaultValue', 'V', 'Valor de la clave o el valor por defecto.'),
  m('containsKey', 'Object key', 'boolean', '¿Existe la clave?'),
  m('containsValue', 'Object value', 'boolean', '¿Existe el valor?'),
  m('remove', 'Object key', 'V', 'Quita la clave y su valor.'),
  m('size', '', 'int', 'Número de pares clave-valor.'),
  m('isEmpty', '', 'boolean', '¿Está vacío?'),
  m('keySet', '', 'Set<K>', 'Conjunto de claves.'),
  m('values', '', 'Collection<V>', 'Colección de valores.'),
  m('entrySet', '', 'Set<Map.Entry<K, V>>', 'Pares clave-valor para recorrer con for-each.'),
  m('putIfAbsent', 'K key, V value', 'V', 'Guarda el valor solo si la clave no existe.'),
  m('clear', '', 'void', 'Vacía el mapa.'),
];

const ENTRY: Member[] = [
  m('getKey', '', 'K', 'Clave del par.'),
  m('getValue', '', 'V', 'Valor del par.'),
  m('setValue', 'V value', 'V', 'Cambia el valor del par.'),
];

const ITERATOR: Member[] = [
  m('hasNext', '', 'boolean', '¿Quedan elementos?'),
  m('next', '', 'E', 'Siguiente elemento.'),
  m('remove', '', 'void', 'Borra el último elemento devuelto.'),
];

const SCANNER: Member[] = [
  m('nextInt', '', 'int', 'Lee un número entero.'),
  m('nextDouble', '', 'double', 'Lee un número decimal.'),
  m('nextLine', '', 'String', 'Lee una línea completa.'),
  m('next', '', 'String', 'Lee la siguiente palabra.'),
  m('nextBoolean', '', 'boolean', 'Lee true o false.'),
  m('hasNext', '', 'boolean', '¿Queda otra palabra?'),
  m('hasNextInt', '', 'boolean', '¿Lo siguiente es un entero?'),
  m('hasNextLine', '', 'boolean', '¿Queda otra línea?'),
  m('close', '', 'void', 'Cierra el Scanner.'),
];

const BUFFERED_READER: Member[] = [
  m('readLine', '', 'String', 'Lee una línea de texto (null al final). Lanza IOException.'),
  m('read', '', 'int', 'Lee un carácter (-1 al final).'),
  m('ready', '', 'boolean', '¿Hay datos listos para leer?'),
  m('close', '', 'void', 'Cierra el lector.'),
];

const RANDOM: Member[] = [
  m('nextInt', 'int bound', 'int', 'Entero aleatorio entre 0 y bound - 1.'),
  m('nextInt', 'int origin, int bound', 'int', 'Entero aleatorio entre origin y bound - 1.'),
  m('nextDouble', '', 'double', 'Decimal aleatorio entre 0.0 y 1.0.'),
  m('nextBoolean', '', 'boolean', 'true o false al azar.'),
];

const THROWABLE: Member[] = [
  m('getMessage', '', 'String', 'Mensaje de la excepción.'),
  m('printStackTrace', '', 'void', 'Muestra la traza del error.'),
  m('getCause', '', 'Throwable', 'Excepción que la provocó.'),
  m('toString', '', 'String', 'Nombre de la clase y mensaje.'),
];

const MATH: Member[] = [
  sm('abs', 'double a', 'double', 'Valor absoluto.'),
  sm('pow', 'double a, double b', 'double', 'a elevado a b.'),
  sm('sqrt', 'double a', 'double', 'Raíz cuadrada.'),
  sm('cbrt', 'double a', 'double', 'Raíz cúbica.'),
  sm('max', 'double a, double b', 'double', 'El mayor de dos valores.'),
  sm('min', 'double a, double b', 'double', 'El menor de dos valores.'),
  sm('round', 'double a', 'long', 'Redondea al entero más cercano.'),
  sm('floor', 'double a', 'double', 'Redondea hacia abajo.'),
  sm('ceil', 'double a', 'double', 'Redondea hacia arriba.'),
  sm('random', '', 'double', 'Decimal aleatorio entre 0.0 y 1.0.'),
  sm('hypot', 'double x, double y', 'double', 'Hipotenusa: raíz de x² + y².'),
  f('PI', 'double', 'Número π (3.14159...).', true),
  f('E', 'double', 'Número e (2.71828...).', true),
];

const INTEGER: Member[] = [
  sm('parseInt', 'String s', 'int', 'Convierte texto en entero. Lanza NumberFormatException.'),
  sm('valueOf', 'String s', 'Integer', 'Convierte texto en Integer.'),
  sm('toString', 'int i', 'String', 'Convierte el entero en texto.'),
  sm('compare', 'int x, int y', 'int', 'Compara dos enteros: <0, 0 o >0.'),
  sm('toBinaryString', 'int i', 'String', 'Representación en binario.'),
  f('MAX_VALUE', 'int', 'Mayor int: 2147483647.', true),
  f('MIN_VALUE', 'int', 'Menor int: -2147483648.', true),
  m('intValue', '', 'int'),
  m('equals', 'Object obj', 'boolean'),
  m('compareTo', 'Integer anotherInteger', 'int'),
];

const DOUBLE: Member[] = [
  sm('parseDouble', 'String s', 'double', 'Convierte texto en decimal. Lanza NumberFormatException.'),
  sm('valueOf', 'String s', 'Double', 'Convierte texto en Double.'),
  sm('toString', 'double d', 'String', 'Convierte el decimal en texto.'),
  sm('compare', 'double d1, double d2', 'int', 'Compara dos decimales.'),
  sm('isNaN', 'double v', 'boolean', '¿No es un número?'),
  f('MAX_VALUE', 'double', 'Mayor double.', true),
  f('MIN_VALUE', 'double', 'Menor double positivo.', true),
  m('doubleValue', '', 'double'),
  m('equals', 'Object obj', 'boolean'),
];

const CHARACTER: Member[] = [
  sm('isDigit', 'char ch', 'boolean', '¿Es un dígito?'),
  sm('isLetter', 'char ch', 'boolean', '¿Es una letra?'),
  sm('isLetterOrDigit', 'char ch', 'boolean', '¿Es letra o dígito?'),
  sm('isUpperCase', 'char ch', 'boolean', '¿Es mayúscula?'),
  sm('isLowerCase', 'char ch', 'boolean', '¿Es minúscula?'),
  sm('isWhitespace', 'char ch', 'boolean', '¿Es un espacio?'),
  sm('toUpperCase', 'char ch', 'char', 'Pasa a mayúscula.'),
  sm('toLowerCase', 'char ch', 'char', 'Pasa a minúscula.'),
  sm('getNumericValue', 'char ch', 'int', 'Valor numérico del carácter.'),
];

const ARRAYS: Member[] = [
  sm('toString', 'Object[] a', 'String', 'Contenido del array: [1, 2, 3].'),
  sm('deepToString', 'Object[] a', 'String', 'Contenido de una matriz.'),
  sm('sort', 'Object[] a', 'void', 'Ordena el array.'),
  sm('fill', 'Object[] a, Object val', 'void', 'Rellena todo el array con un valor.'),
  sm('copyOf', 'Object[] original, int newLength', 'Object[]', 'Copia con otra longitud.'),
  sm('copyOfRange', 'Object[] original, int from, int to', 'Object[]', 'Copia un tramo.'),
  sm('equals', 'Object[] a, Object[] a2', 'boolean', '¿Mismo contenido?'),
  sm('asList', 'Object... a', 'List<Object>', 'Lista fija con los elementos.'),
  sm('binarySearch', 'Object[] a, Object key', 'int', 'Búsqueda binaria en array ordenado.'),
];

const COLLECTIONS: Member[] = [
  sm('sort', 'List<T> list', 'void', 'Ordena la lista.'),
  sm('reverse', 'List<?> list', 'void', 'Invierte el orden de la lista.'),
  sm('shuffle', 'List<?> list', 'void', 'Desordena la lista al azar.'),
  sm('max', 'Collection<T> coll', 'T', 'Mayor elemento.'),
  sm('min', 'Collection<T> coll', 'T', 'Menor elemento.'),
  sm('frequency', 'Collection<?> c, Object o', 'int', 'Veces que aparece el elemento.'),
];

const SYSTEM: Member[] = [
  f('out', 'PrintStream', 'Salida estándar (pantalla).', true),
  f('err', 'PrintStream', 'Salida de errores.', true),
  f('in', 'InputStream', 'Entrada estándar (teclado).', true),
  sm('currentTimeMillis', '', 'long', 'Milisegundos desde 1970.'),
  sm('nanoTime', '', 'long', 'Tiempo en nanosegundos (para medir).'),
  sm('exit', 'int status', 'void', 'Termina el programa.'),
  sm('lineSeparator', '', 'String', 'Salto de línea del sistema.'),
];

const ARRAY: Member[] = [f('length', 'int', 'Número de elementos del array.'), m('clone', '', 'Object', 'Copia del array.')];

/** Miembros por nombre de clase (sin genéricos). */
export const TYPES: Record<string, Member[]> = {
  Object: OBJECT,
  PrintStream: PRINT_STREAM,
  String: STRING,
  StringBuilder: STRING_BUILDER,
  StringBuffer: STRING_BUILDER,
  List: LIST,
  ArrayList: LIST,
  Collection: LIST,
  LinkedList: LINKED_LIST,
  Set: SET,
  HashSet: SET,
  TreeSet: SET,
  LinkedHashSet: SET,
  Map: MAP,
  HashMap: MAP,
  TreeMap: MAP,
  LinkedHashMap: MAP,
  'Map.Entry': ENTRY,
  Entry: ENTRY,
  Iterator: ITERATOR,
  Scanner: SCANNER,
  BufferedReader: BUFFERED_READER,
  Random: RANDOM,
  Throwable: THROWABLE,
  Exception: THROWABLE,
  RuntimeException: THROWABLE,
  IOException: THROWABLE,
  NumberFormatException: THROWABLE,
  ArithmeticException: THROWABLE,
  ArrayIndexOutOfBoundsException: THROWABLE,
  NullPointerException: THROWABLE,
  IllegalArgumentException: THROWABLE,
  InputMismatchException: THROWABLE,
  Math: MATH,
  Integer: INTEGER,
  Double: DOUBLE,
  Character: CHARACTER,
  Arrays: ARRAYS,
  Collections: COLLECTIONS,
  System: SYSTEM,
};

/** Clases que hay que importar, con su paquete. */
export const IMPORTS: Record<string, string> = {
  Scanner: 'java.util',
  ArrayList: 'java.util',
  List: 'java.util',
  LinkedList: 'java.util',
  HashMap: 'java.util',
  Map: 'java.util',
  TreeMap: 'java.util',
  LinkedHashMap: 'java.util',
  HashSet: 'java.util',
  Set: 'java.util',
  TreeSet: 'java.util',
  LinkedHashSet: 'java.util',
  Arrays: 'java.util',
  Collections: 'java.util',
  Random: 'java.util',
  Iterator: 'java.util',
  InputMismatchException: 'java.util',
  BufferedReader: 'java.io',
  InputStreamReader: 'java.io',
  IOException: 'java.io',
  File: 'java.io',
  FileReader: 'java.io',
  FileWriter: 'java.io',
  PrintWriter: 'java.io',
  LocalDate: 'java.time',
};

const JAVA_LANG = [
  'String', 'System', 'Math', 'Integer', 'Double', 'Character', 'Boolean', 'Long', 'StringBuilder', 'Object',
  'Exception', 'RuntimeException', 'NumberFormatException', 'ArithmeticException',
  'ArrayIndexOutOfBoundsException', 'NullPointerException', 'IllegalArgumentException', 'Comparable', 'Override',
];

export const KEYWORDS = [
  'abstract', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'continue', 'default', 'do', 'double',
  'else', 'enum', 'extends', 'false', 'final', 'finally', 'float', 'for', 'if', 'implements', 'import',
  'instanceof', 'int', 'interface', 'long', 'new', 'null', 'package', 'private', 'protected', 'public', 'return',
  'short', 'static', 'super', 'switch', 'this', 'throw', 'throws', 'true', 'try', 'var', 'void', 'while',
];
const KEYWORD_SET = new Set(KEYWORDS);
const MODIFIERS = new Set(['public', 'private', 'protected', 'static', 'final', 'abstract', 'synchronized']);
const PRIMITIVES = new Set(['int', 'double', 'char', 'boolean', 'long', 'float', 'short', 'byte']);

// ---------------------------------------------------------------------------
// Plantillas (como las de Eclipse, más dos del estilo de clase)
// ---------------------------------------------------------------------------

export interface Template {
  label: string;
  detail: string;
  body: string;
  imports?: string[];
}

export const TEMPLATES: Template[] = [
  { label: 'sysout', detail: 'System.out.println()', body: 'System.out.println(${});' },
  { label: 'syserr', detail: 'System.err.println()', body: 'System.err.println(${});' },
  { label: 'main', detail: 'método main', body: 'public static void main(String[] args) {\n\t${}\n}' },
  {
    label: 'fori',
    detail: 'for con índice',
    body: 'for (int ${i} = 0; ${i} < ${n}; ${i}++) {\n\t${}\n}',
  },
  { label: 'foreach', detail: 'for-each', body: 'for (${Tipo} ${elemento} : ${coleccion}) {\n\t${}\n}' },
  { label: 'for', detail: 'bucle for', body: 'for (int ${i} = 0; ${i} < ${n}; ${i}++) {\n\t${}\n}' },
  { label: 'while', detail: 'bucle while', body: 'while (${condicion}) {\n\t${}\n}' },
  { label: 'do', detail: 'bucle do-while', body: 'do {\n\t${}\n} while (${condicion});' },
  { label: 'if', detail: 'sentencia if', body: 'if (${condicion}) {\n\t${}\n}' },
  { label: 'ifelse', detail: 'if-else', body: 'if (${condicion}) {\n\t${}\n} else {\n\t${}\n}' },
  {
    label: 'switch',
    detail: 'sentencia switch',
    body: 'switch (${clave}) {\n\tcase ${valor}:\n\t\t${}\n\t\tbreak;\n\tdefault:\n\t\tbreak;\n}',
  },
  {
    label: 'try',
    detail: 'try-catch',
    body: 'try {\n\t${}\n} catch (${Exception} e) {\n\tSystem.out.println("Error: " + e.getMessage());\n}',
  },
  { label: 'new', detail: 'crear objeto', body: '${Tipo} ${nombre} = new ${Tipo}(${});' },
  { label: 'class', detail: 'clase pública', body: 'public class ${Nombre} {\n\t${}\n}' },
  {
    label: 'tostring',
    detail: 'método toString()',
    body: '@Override\npublic String toString() {\n\treturn ${};\n}',
  },
  {
    label: 'leer',
    detail: 'BufferedReader del teclado',
    body: 'BufferedReader leer = new BufferedReader(new InputStreamReader(System.in));',
    imports: ['java.io.BufferedReader', 'java.io.InputStreamReader'],
  },
  {
    label: 'menu',
    detail: 'menú con do-while y switch',
    body:
      'boolean salir = false;\n' +
      'do {\n' +
      '\tSystem.out.println("1. ${Opción 1}");\n' +
      '\tSystem.out.println("0. Salir");\n' +
      '\tSystem.out.print("Elige una opción: ");\n' +
      '\tint opcion = Integer.parseInt(leer.readLine());\n' +
      '\tswitch (opcion) {\n' +
      '\t\tcase 1:\n' +
      '\t\t\t${}\n' +
      '\t\t\tbreak;\n' +
      '\t\tcase 0:\n' +
      '\t\t\tsalir = true;\n' +
      '\t\t\tbreak;\n' +
      '\t\tdefault:\n' +
      '\t\t\tSystem.out.println("Opción no válida");\n' +
      '\t}\n' +
      '} while (!salir);',
  },
];

/** Vista previa de una plantilla: sin marcas de placeholder y con 4 espacios. */
export function templatePreview(body: string): string {
  return body.replace(/\$\{([^}]*)\}/g, '$1').replace(/\t/g, '    ');
}

// ---------------------------------------------------------------------------
// Análisis del código
// ---------------------------------------------------------------------------

/** Quita comentarios y contenido de cadenas (conservando longitudes) para analizar sin falsos positivos. */
export function blankNoise(code: string): string {
  return code.replace(/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?/g, (s) =>
    s.startsWith('"') ? `"${' '.repeat(Math.max(0, s.length - 2))}"`.slice(0, s.length) : s.replace(/[^\n]/g, ' '),
  );
}

export interface Declaration {
  name: string;
  type: string;
  pos: number;
}

const TYPE_RE = String.raw`[A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*)*(?:\s*<[^;=(){}]*?>)?(?:\s*\[\s*\])*`;
const DECL_RE = new RegExp(String.raw`(?<![\w$.])(${TYPE_RE})\s+([A-Za-z_$][\w$]*)\s*(?=[=;,):\[])`, 'g');
const NOT_TYPES = new Set(['return', 'new', 'else', 'case', 'throw', 'package', 'import', 'instanceof', 'extends', 'implements', 'throws', 'class', 'interface', 'enum']);

/** Declaraciones de variables, parámetros y campos ("Tipo nombre"). */
export function findDeclarations(code: string): Declaration[] {
  const clean = blankNoise(code);
  const out: Declaration[] = [];
  for (const match of clean.matchAll(DECL_RE)) {
    const rawType = match[1].replace(/\s+/g, '');
    const name = match[2];
    if (NOT_TYPES.has(rawType) || KEYWORD_SET.has(name)) continue;
    let type = rawType;
    if (rawType === 'var') {
      const after = clean.slice((match.index ?? 0) + match[0].length);
      const init = /^\s*=\s*(?:new\s+([A-Za-z_$][\w$.]*)|(")|(\d+\.\d*)|(\d+)|'|(true|false))/.exec(after);
      type = init?.[1] ?? (init?.[2] ? 'String' : init?.[3] ? 'double' : init?.[4] ? 'int' : init?.[5] ? 'boolean' : 'Object');
    }
    out.push({ name, type, pos: match.index ?? 0 });
  }
  // declaraciones múltiples: "int a = 1, b, c;"
  const multi = /(?<![\w$.])([A-Za-z_$][\w$<>\[\], ]*?)\s+[A-Za-z_$][\w$]*\s*(?:=[^;,()]*)?((?:,\s*[A-Za-z_$][\w$]*\s*(?:=[^;,()]*)?)+);/g;
  for (const match of clean.matchAll(multi)) {
    const type = match[1].replace(/\s+/g, '');
    const validType = /^[A-Za-z_$][\w$]*(<.*>)?(\[\])*$/.test(type);
    if (!validType || NOT_TYPES.has(type) || (KEYWORD_SET.has(type) && !PRIMITIVES.has(type))) continue;
    for (const extra of match[2].matchAll(/,\s*([A-Za-z_$][\w$]*)/g)) {
      out.push({ name: extra[1], type, pos: (match.index ?? 0) + (extra.index ?? 0) });
    }
  }
  return out;
}

export interface ClassInfo {
  name: string;
  start: number;
  end: number;
  members: Member[];
}

/** Clases declaradas en el código, con sus campos y métodos de primer nivel. */
export function findClasses(code: string): ClassInfo[] {
  const clean = blankNoise(code);
  const classes: ClassInfo[] = [];
  for (const match of clean.matchAll(/\b(?:class|interface|enum|record)\s+([A-Za-z_$][\w$]*)[^{]*\{/g)) {
    const open = (match.index ?? 0) + match[0].length - 1;
    let depth = 0;
    let end = clean.length;
    let level1 = '';
    for (let i = open; i < clean.length; i++) {
      const ch = clean[i];
      if (ch === '{') depth++;
      if (ch === '}') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
      level1 += i > open && depth === 1 && ch !== '}' ? ch : ch === '\n' ? '\n' : ' ';
    }
    const members: Member[] = [];
    const methodRe = /((?:(?:public|private|protected|static|final|abstract|synchronized)\s+)*)([A-Za-z_$][\w$<>\[\], ]*?)\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g;
    for (const mm of level1.matchAll(methodRe)) {
      const type = mm[2].replace(/\s+/g, '');
      // los constructores ("public Punto(...)") no son métodos que se puedan llamar con "."
      if (NOT_TYPES.has(type) || MODIFIERS.has(type) || KEYWORD_SET.has(mm[3]) || mm[3] === match[1]) continue;
      members.push(m(mm[3], mm[4].trim().replace(/\s+/g, ' '), type, undefined, { isStatic: /\bstatic\b/.test(mm[1]) }));
    }
    const fieldRe = /((?:(?:public|private|protected|static|final)\s+)*)([A-Za-z_$][\w$<>\[\], ]*?)\s+([A-Za-z_$][\w$]*)\s*(?=[=;])/g;
    for (const fm of level1.matchAll(fieldRe)) {
      const type = fm[2].replace(/\s+/g, '');
      if (NOT_TYPES.has(type) || KEYWORD_SET.has(fm[3])) continue;
      members.push(f(fm[3], type, undefined, /\bstatic\b/.test(fm[1])));
    }
    classes.push({ name: match[1], start: open, end, members });
  }
  return classes;
}

/** Quita genéricos y espacios: "ArrayList<String>" → "ArrayList". */
export function baseType(type: string): string {
  return type.replace(/\s+/g, '').replace(/<.*>/, '');
}

function isArray(type: string): boolean {
  return /\[\]$/.test(type.replace(/\s+/g, ''));
}

export interface Resolved {
  type: string;
  /** true si la expresión es un nombre de clase (solo miembros estáticos). */
  isStatic: boolean;
}

/** Tipo de una expresión "a", "a.b", "System.out", "this" en la posición indicada. */
export function resolveExpression(code: string, expr: string, pos: number): Resolved | null {
  const parts = expr.split('.').map((p) => p.trim());
  const decls = findDeclarations(code);
  const classes = findClasses(code);
  const first = parts[0];
  let current: Resolved | null = null;

  if (first === 'this') {
    const enclosing = classes.filter((c) => c.start <= pos && pos <= c.end).pop();
    current = enclosing ? { type: enclosing.name, isStatic: false } : null;
  } else if (/^".*"$/.test(first) || first === '""') {
    current = { type: 'String', isStatic: false };
  } else {
    const before = decls.filter((d) => d.name === first && d.pos < pos);
    const decl = before.length ? before[before.length - 1] : decls.find((d) => d.name === first);
    if (decl) current = { type: decl.type, isStatic: false };
    else if (TYPES[first] || classes.some((c) => c.name === first)) current = { type: first, isStatic: true };
    else if (/^[A-Z]/.test(first)) current = { type: first, isStatic: true };
  }

  for (const part of parts.slice(1)) {
    if (!current) return null;
    const field = membersOf(code, current).find((mem) => mem.kind === 'field' && mem.name === part);
    if (field) {
      current = { type: field.type, isStatic: false };
    } else if (current.isStatic && part === 'Entry' && baseType(current.type) === 'Map') {
      current = { type: 'Map.Entry', isStatic: true };
    } else {
      return null;
    }
  }
  return current;
}

/** Miembros disponibles para un tipo resuelto. */
export function membersOf(code: string, resolved: Resolved): Member[] {
  const type = resolved.type.replace(/\s+/g, '');
  if (isArray(type)) return ARRAY;
  if (PRIMITIVES.has(type)) return [];
  const base = baseType(type);
  const own = findClasses(code).find((c) => c.name === base);
  let members: Member[];
  if (own) members = [...own.members, ...OBJECT];
  else if (TYPES[base]) members = TYPES[base];
  else if (/Exception$|Error$/.test(base)) members = THROWABLE;
  else members = OBJECT;
  if (resolved.isStatic) return members.filter((mem) => mem.isStatic);
  // en instancias se ocultan los estáticos de utilidades (texto.valueOf no tiene sentido)
  return members.filter((mem) => !mem.isStatic || own !== undefined);
}

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------

export interface TextInsert {
  from: number;
  insert: string;
}

/** Inserción necesaria para importar una clase (o null si ya está importada o es de java.lang). */
export function importInsertion(code: string, fqn: string): TextInsert | null {
  const dot = fqn.lastIndexOf('.');
  const pkg = fqn.slice(0, dot);
  const escaped = (s: string) => s.replace(/\./g, '\\.');
  const already = new RegExp(String.raw`^\s*import\s+(?:${escaped(fqn)}|${escaped(pkg)}\.\*)\s*;`, 'm');
  if (pkg === 'java.lang' || already.test(code)) return null;
  const line = `import ${fqn};`;
  const imports = [...code.matchAll(/^[ \t]*import\s+[\w.*]+\s*;[^\n]*$/gm)];
  if (imports.length) {
    const last = imports[imports.length - 1];
    return { from: (last.index ?? 0) + last[0].length, insert: `\n${line}` };
  }
  const pkgLine = /^[ \t]*package\s+[\w.]+\s*;[^\n]*$/m.exec(code);
  if (pkgLine) {
    // se coloca en la primera línea con código tras el package, respetando las líneas en blanco
    const afterPkg = pkgLine.index + pkgLine[0].length;
    const nextCode = /\n[ \t]*\n\s*(?=\S)/.exec(code.slice(afterPkg));
    if (nextCode) return { from: afterPkg + nextCode.index + nextCode[0].length, insert: `${line}\n\n` };
    return { from: afterPkg, insert: `\n\n${line}` };
  }
  return { from: 0, insert: `${line}\n\n` };
}

/** Une varios imports en una sola inserción: se aplican uno tras otro y se compara el resultado. */
export function importsFor(code: string, fqns: string[]): TextInsert | null {
  let text = code;
  for (const fqn of fqns) {
    const ins = importInsertion(text, fqn);
    if (ins) text = text.slice(0, ins.from) + ins.insert + text.slice(ins.from);
  }
  if (text === code) return null;
  let start = 0;
  while (start < code.length && code[start] === text[start]) start++;
  let end = 0;
  while (end < code.length - start && code[code.length - 1 - end] === text[text.length - 1 - end]) end++;
  return { from: start, insert: text.slice(start, text.length - end) };
}

// ---------------------------------------------------------------------------
// Completions de CodeMirror
// ---------------------------------------------------------------------------

/** Plantilla de snippet para un método: charAt(${index}). */
export function methodSnippet(member: Member): string {
  if (member.insert) return member.insert;
  if (member.kind === 'field') return member.name;
  const names = (member.params ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.replace(/\.\.\./, ' ').split(/\s+/).pop() ?? 'arg');
  return `${member.name}(${names.map((n) => '${' + n + '}').join(', ')})`;
}

function memberCompletion(member: Member): Completion {
  const isMethod = member.kind === 'method';
  const apply = snippet(methodSnippet(member) + (isMethod && !(member.params ?? '').trim() && !member.insert ? '${}' : ''));
  return {
    label: member.name,
    type: isMethod ? 'method' : member.isStatic && /^[A-Z_]+$/.test(member.name) ? 'constant' : 'property',
    detail: isMethod ? `(${member.params ?? ''}) : ${member.type}` : `: ${member.type}`,
    info: member.info,
    apply,
    boost: member.kind === 'field' ? 1 : 0,
  };
}

function withImports(apply: (view: EditorView, completion: Completion, from: number, to: number) => void, fqns: string[]) {
  return (view: EditorView, completion: Completion, from: number, to: number) => {
    const ins = importsFor(view.state.doc.toString(), fqns);
    if (ins && ins.from <= from) {
      view.dispatch({ changes: ins });
      apply(view, completion, from + ins.insert.length, to + ins.insert.length);
    } else {
      apply(view, completion, from, to);
    }
  };
}

function templateCompletion(t: Template): Completion {
  const apply = snippet(t.body);
  return {
    label: t.label,
    type: 'text',
    detail: t.detail,
    info: () => {
      const pre = document.createElement('pre');
      pre.className = 'cm-template-preview';
      pre.textContent = templatePreview(t.body);
      return pre;
    },
    apply: t.imports ? withImports(apply, t.imports) : apply,
    boost: -1,
  };
}

function classCompletion(name: string): Completion {
  const pkg = IMPORTS[name];
  const completion: Completion = { label: name, type: 'class', detail: pkg ?? 'java.lang', boost: -2 };
  if (pkg) {
    completion.apply = withImports((view, _c, from, to) => {
      view.dispatch({ changes: { from, to, insert: name }, selection: { anchor: from + name.length } });
    }, [`${pkg}.${name}`]);
  }
  return completion;
}

const SKIP_TOKENS = ['StringLiteral', 'LineComment', 'BlockComment', 'TextBlock', 'CharacterLiteral'];
const KEYWORD_TEMPLATES = new Set(['if', 'do', 'while', 'for', 'switch', 'try', 'new', 'class']);

/** Opciones sin punto (variables, métodos, clases, palabras clave y plantillas). */
export function identifierOptions(code: string, pos: number, explicit: boolean): Completion[] {
  const seen = new Set<string>();
  const options: Completion[] = [];
  const add = (c: Completion) => {
    const key = `${c.type}:${c.label}`;
    if (seen.has(key)) return;
    seen.add(key);
    options.push(c);
  };

  for (const d of findDeclarations(code)) {
    if (d.pos < pos || explicit) add({ label: d.name, type: 'variable', detail: `: ${d.type}`, boost: 3 });
  }
  const classes = findClasses(code);
  const enclosing = classes.filter((c) => c.start <= pos && pos <= c.end).pop();
  for (const mem of enclosing?.members ?? []) {
    if (mem.kind === 'method') add({ ...memberCompletion(mem), boost: 2 });
  }
  for (const c of classes) add({ label: c.name, type: 'class', detail: 'tu clase', boost: 1 });
  for (const t of TEMPLATES) {
    if (explicit || !KEYWORD_TEMPLATES.has(t.label)) add(templateCompletion(t));
  }
  for (const name of [...JAVA_LANG, ...Object.keys(IMPORTS)]) add(classCompletion(name));
  for (const k of KEYWORDS) add({ label: k, type: 'keyword', boost: -3 });
  return options;
}

/** Fuente de autocompletado para javaLanguage.data. */
export function javaCompletionSource(context: CompletionContext): CompletionResult | null {
  if (context.tokenBefore(SKIP_TOKENS)) return null;
  const code = context.state.doc.toString();

  // Miembros tras un punto: "texto.", "System.out.pri", "this.x"
  const member = context.matchBefore(/(?:"[^"\n]*"|[A-Za-z_$][\w$]*)(?:\s*\.\s*[A-Za-z_$][\w$]*)*\s*\.\s*[\w$]*$/);
  if (member) {
    const dot = member.text.lastIndexOf('.');
    const expr = member.text.slice(0, dot).replace(/\s+/g, '');
    const before = code.slice(0, member.from);
    if (/\d$/.test(expr) && /^\d/.test(expr)) return null; // número decimal "3."
    if (/\.\s*$/.test(before)) return null; // cadena con llamadas: no se resuelve
    const resolved = resolveExpression(code, expr, member.from);
    if (!resolved) return null;
    const options = membersOf(code, resolved).map(memberCompletion);
    if (!options.length) return null;
    const from = member.from + dot + 1 + (member.text.slice(dot + 1).length - member.text.slice(dot + 1).trimStart().length);
    return { from, options, validFor: /^[\w$]*$/ };
  }

  const word = context.matchBefore(/[A-Za-z_$][\w$]*/);
  if (!context.explicit && (!word || word.text.length < 2)) return null;
  const from = word ? word.from : context.pos;
  // no sugerir el nombre de una variable que se está declarando: "int nu|"
  if (!context.explicit && word && /(?:^|[^\w$.])(?:[A-Z][\w$]*(?:<[^>]*>)?(?:\[\])*|int|double|char|boolean|long|float|short|byte|var)\s+$/.test(code.slice(Math.max(0, from - 60), from))) {
    return null;
  }
  return { from, options: identifierOptions(code, from, context.explicit), validFor: /^[\w$]*$/ };
}
