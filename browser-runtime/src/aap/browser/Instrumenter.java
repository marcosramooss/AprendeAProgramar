package aap.browser;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;

import org.objectweb.asm.ClassReader;
import org.objectweb.asm.ClassVisitor;
import org.objectweb.asm.ClassWriter;
import org.objectweb.asm.Label;
import org.objectweb.asm.MethodVisitor;
import org.objectweb.asm.Opcodes;

/** Añade {@code Guard.tick()} antes de cada salto hacia atrás (el final de cada vuelta de un bucle). */
final class Instrumenter {

    private static final String GUARD = "aap/browser/Guard";

    private Instrumenter() {
    }

    static void instrument(Path classesDir) throws IOException {
        List<Path> classes;
        try (Stream<Path> walk = Files.walk(classesDir)) {
            classes = walk.filter(p -> p.toString().endsWith(".class")).toList();
        }
        for (Path file : classes) {
            ClassReader reader = new ClassReader(Files.readAllBytes(file));
            ClassWriter writer = new ClassWriter(reader, ClassWriter.COMPUTE_MAXS);
            reader.accept(new ClassVisitor(Opcodes.ASM9, writer) {
                @Override
                public MethodVisitor visitMethod(int access, String name, String descriptor, String signature,
                        String[] exceptions) {
                    MethodVisitor mv = super.visitMethod(access, name, descriptor, signature, exceptions);
                    return new MethodVisitor(Opcodes.ASM9, mv) {
                        private final Set<Label> seen = new HashSet<>();

                        @Override
                        public void visitLabel(Label label) {
                            seen.add(label);
                            super.visitLabel(label);
                        }

                        @Override
                        public void visitJumpInsn(int opcode, Label label) {
                            if (seen.contains(label)) {
                                super.visitMethodInsn(Opcodes.INVOKESTATIC, GUARD, "tick", "()V", false);
                            }
                            super.visitJumpInsn(opcode, label);
                        }
                    };
                }
            }, 0);
            Files.write(file, writer.toByteArray());
        }
    }
}
