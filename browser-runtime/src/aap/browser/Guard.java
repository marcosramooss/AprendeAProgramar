package aap.browser;

/**
 * Límite de tiempo para la versión del navegador. CheerpJ no puede interrumpir un
 * bucle que no cede el control, así que al compilar se añade una llamada a
 * {@link #tick()} al final de cada vuelta de bucle: cuando se pasa el tiempo, el propio
 * programa se detiene, y de vez en cuando cede el control para que la página responda.
 */
public final class Guard {

    /** Se lanza al agotar el tiempo. Es un Error para que un catch (Exception e) no lo atrape. */
    public static final class TimeLimit extends Error {
        private static final long serialVersionUID = 1L;

        TimeLimit() {
            super("Tiempo agotado", null, false, false);
        }
    }

    private static volatile long deadline = Long.MAX_VALUE;
    private static int ticks;

    private Guard() {
    }

    static void start(long timeoutMs) {
        deadline = System.currentTimeMillis() + timeoutMs;
        ticks = 0;
    }

    static void stop() {
        deadline = Long.MAX_VALUE;
    }

    public static void tick() {
        if (++ticks < 20_000) {
            return;
        }
        ticks = 0;
        if (System.currentTimeMillis() > deadline) {
            throw new TimeLimit();
        }
        Thread.yield();
    }
}
