package aap.runtime;

import java.io.BufferedInputStream;
import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.FilterOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.Arrays;

/**
 * Arranca el programa del alumno haciendo que System.in entregue la entrada línea
 * a línea, como una consola. Así varios BufferedReader, Scanner o la clase Lecturas
 * pueden leer del teclado a la vez sin que el primero se quede con toda la entrada.
 */
public final class Lanzador {

    /**
     * En la ejecución paso a paso, bytes escritos hasta ahora en System.out. El
     * depurador lo lee en cada paso para saber qué parte de la salida ya se ha mostrado.
     */
    static volatile long bytesEscritos;

    private Lanzador() {
    }

    public static void main(String[] args) throws Throwable {
        System.setIn(new LineaALinea(System.in));
        if (Boolean.getBoolean("aap.traza")) {
            // Sin búfer intermedio: cada print llega (y se cuenta) en el momento.
            System.setOut(new PrintStream(new Contador(new FileOutputStream(FileDescriptor.out)), true,
                    StandardCharsets.UTF_8));
        }
        Class<?> clase = Class.forName(args[0]);
        Method main = clase.getDeclaredMethod("main", String[].class);
        main.setAccessible(true);
        try {
            main.invoke(null, (Object) Arrays.copyOfRange(args, 1, args.length));
        } catch (InvocationTargetException e) {
            Throwable causa = e.getCause();
            limpiar(causa);
            throw causa;
        }
    }

    /** Quita del rastro de la excepción las líneas del lanzador y de la reflexión. */
    private static void limpiar(Throwable t) {
        StackTraceElement[] pila = t.getStackTrace();
        int fin = pila.length;
        while (fin > 0) {
            String c = pila[fin - 1].getClassName();
            if (c.startsWith("aap.runtime.") || c.startsWith("java.lang.reflect.")
                    || c.startsWith("jdk.internal.reflect.")) {
                fin--;
            } else {
                break;
            }
        }
        t.setStackTrace(Arrays.copyOf(pila, fin));
    }

    /** Cuenta los bytes que el programa escribe en la salida estándar. */
    private static final class Contador extends FilterOutputStream {

        Contador(OutputStream out) {
            super(out);
        }

        @Override
        public void write(int b) throws IOException {
            out.write(b);
            bytesEscritos++;
        }

        @Override
        public void write(byte[] b, int off, int len) throws IOException {
            out.write(b, off, len);
            bytesEscritos += len;
        }
    }

    /** Flujo que nunca devuelve más de una línea por lectura. */
    private static final class LineaALinea extends InputStream {

        private final InputStream in;

        LineaALinea(InputStream in) {
            this.in = new BufferedInputStream(in);
        }

        @Override
        public int read() throws IOException {
            return in.read();
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (len == 0) {
                return 0;
            }
            int n = 0;
            while (n < len) {
                int c = in.read();
                if (c < 0) {
                    return n == 0 ? -1 : n;
                }
                b[off + n++] = (byte) c;
                if (c == '\n') {
                    break;
                }
            }
            return n;
        }

        @Override
        public int available() {
            return 0;
        }
    }
}
