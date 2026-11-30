import { CompletionContext } from '@codemirror/autocomplete';
import { java } from '@codemirror/lang-java';
import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import {
  findClasses,
  findDeclarations,
  importInsertion,
  importsFor,
  javaCompletionSource,
  membersOf,
  methodSnippet,
  resolveExpression,
  TEMPLATES,
  templatePreview,
} from './javaCompletion';

/** Ejecuta la fuente con el cursor donde está la marca "|". */
function complete(codeWithCursor: string, explicit = false) {
  const pos = codeWithCursor.indexOf('|');
  const doc = codeWithCursor.replace('|', '');
  const state = EditorState.create({ doc, extensions: [java()] });
  return javaCompletionSource(new CompletionContext(state, pos, explicit));
}

const labels = (r: ReturnType<typeof complete>) => (r?.options ?? []).map((o) => o.label);

const PROGRAMA = `package Ejemplos;

import java.io.*;

public class Ejercicio1 {

    public static void main(String[] args) throws IOException {
        BufferedReader leer = new BufferedReader(new InputStreamReader(System.in));
        String nombre = leer.readLine();
        int[] notas = new int[5];
        ArrayList<String> lista = new ArrayList<>();
        HashMap<String, Integer> edades = new HashMap<>();
        var texto = "hola";
        for (String s : lista) {
            System.out.println(s);
        }
        try {
            int n = Integer.parseInt(nombre);
        } catch (NumberFormatException e) {
            System.out.println(e.getMessage());
        }
    }
}
`;

describe('findDeclarations', () => {
  const decls = findDeclarations(PROGRAMA);
  const typeOf = (name: string) => decls.find((d) => d.name === name)?.type;

  it('encuentra variables, parámetros, for-each y catch', () => {
    expect(typeOf('args')).toBe('String[]');
    expect(typeOf('leer')).toBe('BufferedReader');
    expect(typeOf('nombre')).toBe('String');
    expect(typeOf('notas')).toBe('int[]');
    expect(typeOf('lista')).toBe('ArrayList<String>');
    expect(typeOf('edades')).toBe('HashMap<String,Integer>');
    expect(typeOf('s')).toBe('String');
    expect(typeOf('n')).toBe('int');
    expect(typeOf('e')).toBe('NumberFormatException');
  });

  it('deduce el tipo de var', () => {
    expect(typeOf('texto')).toBe('String');
    expect(findDeclarations('var l = new ArrayList<Integer>();')[0].type).toBe('ArrayList');
  });

  it('no confunde return, new ni llamadas con declaraciones', () => {
    const names = findDeclarations('return x;\nnew Foo(a);\nSystem.out.println(y);').map((d) => d.name);
    expect(names).toEqual([]);
  });

  it('ignora comentarios y cadenas', () => {
    expect(findDeclarations('// int falso = 1;\nString s = "int otro = 2;";').map((d) => d.name)).toEqual(['s']);
  });

  it('entiende declaraciones múltiples', () => {
    expect(findDeclarations('int a = 1, b, c = 3;').map((d) => d.name).sort()).toEqual(['a', 'b', 'c']);
  });
});

describe('findClasses', () => {
  const code = `class Punto {
    private int x;
    private static int contador = 0;
    public Punto(int x) { this.x = x; int local = 2; }
    public int getX() { return x; }
    public static Punto origen() { return new Punto(0); }
}`;

  it('devuelve campos y métodos de primer nivel', () => {
    const [punto] = findClasses(code);
    expect(punto.name).toBe('Punto');
    const names = punto.members.map((mem) => mem.name).sort();
    expect(names).toEqual(['contador', 'getX', 'origen', 'x']);
    expect(punto.members.find((mem) => mem.name === 'origen')?.isStatic).toBe(true);
  });
});

describe('resolveExpression y membersOf', () => {
  const pos = PROGRAMA.indexOf('try');
  const names = (expr: string) => {
    const r = resolveExpression(PROGRAMA, expr, pos);
    return r ? membersOf(PROGRAMA, r).map((mem) => mem.name) : null;
  };

  it('resuelve variables de la biblioteca estándar', () => {
    expect(names('nombre')).toContain('charAt');
    expect(names('nombre')).not.toContain('valueOf');
    expect(names('lista')).toEqual(expect.arrayContaining(['add', 'get', 'size']));
    expect(names('edades')).toEqual(expect.arrayContaining(['put', 'getOrDefault', 'keySet']));
    expect(names('leer')).toContain('readLine');
    expect(names('notas')).toEqual(['length', 'clone']);
  });

  it('resuelve cadenas de campos estáticos', () => {
    expect(names('System')).toEqual(expect.arrayContaining(['out', 'err', 'in', 'exit']));
    expect(names('System.out')).toEqual(['println', 'print', 'printf']);
  });

  it('solo muestra estáticos al usar el nombre de la clase', () => {
    expect(names('Math')).toEqual(expect.arrayContaining(['pow', 'sqrt', 'PI']));
    expect(names('Integer')).toContain('parseInt');
    expect(names('Integer')).not.toContain('intValue');
    expect(names('String')).toEqual(['valueOf', 'format', 'join']);
  });

  it('usa los miembros de las clases del alumno y this', () => {
    const code = `public class Coche {
    private String marca;
    public String getMarca() { return marca; }
    public void arrancar() { this. }
}
class Main { void f() { Coche c = new Coche(); c. } }`;
    const r = resolveExpression(code, 'c', code.lastIndexOf('c.'));
    expect(membersOf(code, r!).map((mem) => mem.name)).toEqual(
      expect.arrayContaining(['marca', 'getMarca', 'arrancar', 'toString']),
    );
    const self = resolveExpression(code, 'this', code.indexOf('this.'));
    expect(self?.type).toBe('Coche');
  });
});

describe('importInsertion', () => {
  it('añade el import tras el último import', () => {
    const code = 'package P;\n\nimport java.io.*;\n\npublic class A {}';
    const ins = importInsertion(code, 'java.util.ArrayList')!;
    const result = code.slice(0, ins.from) + ins.insert + code.slice(ins.from);
    expect(result).toBe('package P;\n\nimport java.io.*;\nimport java.util.ArrayList;\n\npublic class A {}');
  });

  it('lo añade tras la línea package si no hay imports', () => {
    const code = 'package P;\n\npublic class A {}';
    const ins = importInsertion(code, 'java.util.Scanner')!;
    expect(code.slice(0, ins.from) + ins.insert + code.slice(ins.from)).toBe(
      'package P;\n\nimport java.util.Scanner;\n\npublic class A {}',
    );
  });

  it('respeta varias líneas en blanco tras el package', () => {
    const code = 'package P;\n\n\npublic class A {}';
    const ins = importInsertion(code, 'java.util.Scanner')!;
    expect(code.slice(0, ins.from) + ins.insert + code.slice(ins.from)).toBe(
      'package P;\n\n\nimport java.util.Scanner;\n\npublic class A {}',
    );
  });

  it('une varios imports en una sola inserción', () => {
    const code = 'package P;\n\npublic class A {}';
    const ins = importsFor(code, ['java.io.BufferedReader', 'java.io.InputStreamReader'])!;
    expect(code.slice(0, ins.from) + ins.insert + code.slice(ins.from)).toBe(
      'package P;\n\nimport java.io.BufferedReader;\nimport java.io.InputStreamReader;\n\npublic class A {}',
    );
    expect(importsFor('import java.io.*;\nclass A {}', ['java.io.BufferedReader'])).toBeNull();
  });

  it('lo añade al principio si no hay package', () => {
    const ins = importInsertion('public class A {}', 'java.util.Random')!;
    expect(ins).toEqual({ from: 0, insert: 'import java.util.Random;\n\n' });
  });

  it('no repite imports ni importa java.lang', () => {
    expect(importInsertion('import java.util.*;\nclass A {}', 'java.util.ArrayList')).toBeNull();
    expect(importInsertion('import java.util.ArrayList;\nclass A {}', 'java.util.ArrayList')).toBeNull();
    expect(importInsertion('class A {}', 'java.lang.Math')).toBeNull();
  });
});

describe('plantillas y snippets', () => {
  it('incluye las plantillas de Eclipse y las del curso', () => {
    const names = TEMPLATES.map((t) => t.label);
    expect(names).toEqual(expect.arrayContaining(['sysout', 'main', 'fori', 'foreach', 'try', 'leer', 'menu']));
  });

  it('genera la vista previa sin marcas', () => {
    const sysout = TEMPLATES.find((t) => t.label === 'sysout')!;
    expect(templatePreview(sysout.body)).toBe('System.out.println();');
    const fori = TEMPLATES.find((t) => t.label === 'fori')!;
    expect(templatePreview(fori.body)).toContain('for (int i = 0; i < n; i++) {\n    \n}');
  });

  it('usa los nombres de los parámetros como huecos', () => {
    expect(methodSnippet({ name: 'substring', kind: 'method', params: 'int beginIndex, int endIndex', type: 'String' })).toBe(
      'substring(${beginIndex}, ${endIndex})',
    );
    expect(methodSnippet({ name: 'printf', kind: 'method', params: 'String format, Object... args', type: 'void' })).toBe(
      'printf(${format}, ${args})',
    );
  });
});

describe('javaCompletionSource', () => {
  it('sugiere miembros al escribir un punto', () => {
    const r = complete('class A { void f() { String texto = "x"; texto.| } }');
    expect(labels(r)).toEqual(expect.arrayContaining(['length', 'charAt', 'toUpperCase']));
  });

  it('filtra desde lo escrito tras el punto', () => {
    const code = 'class A { void f() { System.out.pri| } }';
    const r = complete(code);
    expect(r?.from).toBe(code.indexOf('pri'));
    expect(labels(r)).toContain('println');
  });

  it('no sugiere dentro de cadenas ni comentarios', () => {
    expect(complete('class A { String s = "texto.|"; }')).toBeNull();
    expect(complete('class A { // System.out.| \n}')).toBeNull();
  });

  it('con Ctrl+Espacio muestra variables, plantillas y palabras clave', () => {
    const r = complete('class A { void f() { int contador = 0; | } }', true);
    const all = labels(r);
    expect(all).toEqual(expect.arrayContaining(['contador', 'sysout', 'fori', 'while', 'ArrayList', 'return']));
  });

  it('al escribir sin Ctrl+Espacio no ofrece plantillas con nombre de palabra clave', () => {
    const r = complete('class A { void f() { wh| } }');
    const whiles = (r?.options ?? []).filter((o) => o.label === 'while');
    expect(whiles.map((o) => o.type)).toEqual(['keyword']);
    expect(labels(complete('class A { void f() { sys| } }'))).toContain('sysout');
  });

  it('no abre sugerencias con una sola letra ni al nombrar una variable nueva', () => {
    expect(complete('class A { void f() { s| } }')).toBeNull();
    expect(complete('class A { void f() { String nom| } }')).toBeNull();
  });
});
