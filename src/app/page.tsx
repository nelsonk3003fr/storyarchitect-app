"use client";

export default function HomePage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen text-white p-8">
      <h1 className="text-4xl font-bold text-center mb-4">La page de test fonctionne !</h1>
      <p className="text-center text-slate-300">
        Cela confirme que la configuration de base de votre projet Next.js et Tailwind est correcte.
      </p>
      <p className="mt-6 text-center text-slate-400">
        La prochaine étape est de réintroduire votre code original pour trouver la cause du chargement infini.
      </p>
    </div>
  );
}
