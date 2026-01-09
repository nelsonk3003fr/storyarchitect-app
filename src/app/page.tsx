"use client";

import React, { useState, useMemo } from 'react';
import { GoogleGenerativeAI } from "@google/generative-ai";
import { 
  DndContext, 
  closestCenter, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors,
  DragEndEvent 
} from '@dnd-kit/core';
import { 
  arrayMove, 
  SortableContext, 
  sortableKeyboardCoordinates, 
  rectSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Upload, BookOpen, GitGraph, BrainCircuit, Search, Plus, Layout, Save } from 'lucide-react';

// --- TYPES ---

interface Scene {
  id: string;
  titre: string;
  contenu_complet: string;
  intrigue: string;
  date_chrono: string; // Format YYYY-MM-DD ou texte libre
  ordre_narratif: number;
}

type ViewMode = 'book' | 'graph';

// --- COMPOSANT CARTE (DRAGGABLE) ---

const SceneCard = ({ scene, viewMode }: { scene: Scene; viewMode: ViewMode }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: scene.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`
        relative group bg-slate-800 border border-slate-700 rounded-lg p-4 cursor-grab active:cursor-grabbing hover:border-indigo-500 transition-all shadow-sm
        ${viewMode === 'graph' ? 'min-w-[250px] max-w-[250px] flex-shrink-0' : 'h-full'}
      `}
    >
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs font-bold px-2 py-1 rounded bg-indigo-900/50 text-indigo-300 uppercase tracking-wider">
          {scene.intrigue || "Principal"}
        </span>
        <span className="text-xs text-slate-500">{scene.date_chrono}</span>
      </div>
      <h3 className="font-semibold text-slate-100 mb-2 line-clamp-2">{scene.titre}</h3>
      <p className="text-sm text-slate-400 line-clamp-4">{scene.contenu_complet}</p>
    </div>
  );
};

// --- APPLICATION PRINCIPALE ---

export default function StoryArchitect() {
  // ETATS
  const [apiKey, setApiKey] = useState('');
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('book');
  const [searchQuery, setSearchQuery] = useState('');

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // --- LOGIQUE IA (GEMINI) ---

  const fileToGenerativePart = async (file: File) => {
    return new Promise<{ inlineData: { data: string; mimeType: string } }>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Data = (reader.result as string).split(',')[1];
        resolve({
          inlineData: { data: base64Data, mimeType: file.type },
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!apiKey) return alert("Veuillez entrer une clé API Gemini d'abord.");
    if (!e.target.files) return;

    setLoading(true);
    const files = Array.from(e.target.files);

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const imageParts = await Promise.all(files.map(fileToGenerativePart));

      const prompt = `
        Agis comme un architecte narratif expert. Analyse ces notes (images/documents).
        Extrais chaque scène distinctement.
        Retourne UNIQUEMENT un tableau JSON valide sans Markdown.
        Structure attendue pour chaque objet :
        - id: string (génère un uuid unique)
        - titre: string (titre court)
        - contenu_complet: string (transcription fidèle et nettoyage)
        - intrigue: string (déduis le nom de l'arc narratif ex: "Enquête", "Romance", "Passé")
        - date_chrono: string (déduis une date ou une période temporelle approximative)
        - ordre_narratif: number (incrémental)
      `;

      const result = await model.generateContent([prompt, ...imageParts]);
      const response = result.response;
      const text = response.text();
      
      // Nettoyage du JSON (au cas où Gemini mettrait des backticks)
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const newScenes = JSON.parse(cleanJson);

      // Ajout aux scènes existantes
      setScenes(prev => [...prev, ...newScenes]);

    } catch (error) {
      console.error("Erreur Gemini:", error);
      alert("Erreur lors de l'analyse. Vérifiez la console et votre clé API.");
    } finally {
      setLoading(false);
    }
  };

  // --- LOGIQUE UI ---

  // Filtrage
  const filteredScenes = useMemo(() => {
    return scenes.filter(s => 
      s.titre.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.intrigue.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.contenu_complet.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [scenes, searchQuery]);

  // Tri par Swimlanes (Pour la vue Graphe)
  const swimlanes = useMemo(() => {
    const lanes: Record<string, Scene[]> = {};
    filteredScenes.forEach(scene => {
      const key = scene.intrigue || "Général";
      if (!lanes[key]) lanes[key] = [];
      lanes[key].push(scene);
    });
    // Tri chronologique à l'intérieur des lanes (rudimentaire pour l'instant)
    Object.keys(lanes).forEach(key => {
      lanes[key].sort((a, b) => a.date_chrono.localeCompare(b.date_chrono));
    });
    return lanes;
  }, [filteredScenes]);

  // Gestion du Drag & Drop (Réorganiser l'ordre narratif)
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (active.id !== over?.id) {
      setScenes((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over?.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 font-sans selection:bg-indigo-500/30">
      
      {/* HEADER */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
              <BrainCircuit className="text-white w-5 h-5" />
            </div>
            <h1 className="font-bold text-lg hidden md:block">Story Architect AI</h1>
          </div>

          {/* API Key Input */}
          <div className="flex-1 max-w-md">
            {!apiKey ? (
               <input 
               type="password" 
               placeholder="Collez votre Clé API Gemini ici..." 
               className="w-full bg-slate-800 border border-red-500/50 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-red-500 placeholder-slate-500"
               onChange={(e) => setApiKey(e.target.value)}
             />
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input 
                  type="text" 
                  placeholder="Rechercher une scène, un personnage..." 
                  className="w-full bg-slate-800 border border-slate-700 rounded-full pl-10 pr-4 py-1.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            )}
           
          </div>

          <div className="flex items-center gap-2">
            <button className="p-2 hover:bg-slate-800 rounded-md transition-colors text-slate-400 hover:text-white">
              <Save className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 flex gap-6">
        
        {/* MAIN CONTENT */}
        <div className="flex-1">
          
          {/* TOOLBAR */}
          <div className="flex justify-between items-center mb-8">
            <div className="flex bg-slate-800 p-1 rounded-lg border border-slate-700">
              <button 
                onClick={() => setViewMode('book')}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-sm transition-all ${viewMode === 'book' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
              >
                <BookOpen className="w-4 h-4" /> Livre
              </button>
              <button 
                onClick={() => setViewMode('graph')}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-sm transition-all ${viewMode === 'graph' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
              >
                <GitGraph className="w-4 h-4" /> Chrono
              </button>
            </div>

            <label className={`cursor-pointer flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all ${loading ? 'opacity-50 pointer-events-none' : ''}`}>
              {loading ? (
                <span className="animate-spin">⏳</span>
              ) : (
                <Upload className="w-4 h-4 text-indigo-400" />
              )}
              <span className="text-sm font-medium">Importer des notes</span>
              <input type="file" multiple onChange={handleFileUpload} className="hidden" accept="image/*,.pdf,.txt" />
            </label>
          </div>

          {/* VUE LIVRE (GRID) */}
          {viewMode === 'book' && (
            <DndContext 
              sensors={sensors} 
              collisionDetection={closestCenter} 
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={scenes.map(s => s.id)} strategy={rectSortingStrategy}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredScenes.map((scene) => (
                    <SceneCard key={scene.id} scene={scene} viewMode="book" />
                  ))}
                  {scenes.length === 0 && !loading && (
                    <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-800 rounded-xl text-slate-500">
                      <p>Aucune scène.</p>
                      <p className="text-sm mt-2">Importez vos notes ou photos de carnets pour commencer.</p>
                    </div>
                  )}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {/* VUE GRAPHE (SWIMLANES) */}
          {viewMode === 'graph' && (
            <div className="space-y-8 overflow-x-auto pb-8">
              {Object.entries(swimlanes).map(([laneName, laneScenes]) => (
                <div key={laneName} className="relative">
                  <div className="flex items-center gap-4 mb-3 sticky left-0">
                    <div className="h-px bg-slate-700 flex-1"></div>
                    <span className="text-sm font-bold text-indigo-400 bg-slate-900 px-3 py-1 border border-indigo-500/30 rounded-full">
                      {laneName}
                    </span>
                    <div className="h-px bg-slate-700 flex-1"></div>
                  </div>
                  
                  <div className="flex gap-4 px-4 overflow-x-auto min-h-[180px] items-center p-2 bg-slate-900/50 rounded-xl border border-slate-800/50">
                    {laneScenes.map((scene) => (
                      <div key={scene.id} className="min-w-[250px] max-w-[250px] flex-shrink-0 bg-slate-800 border border-slate-700 rounded-lg p-4 hover:border-indigo-500 transition-colors">
                        <span className="text-xs text-slate-500 block mb-1">{scene.date_chrono}</span>
                        <h4 className="font-semibold text-slate-200">{scene.titre}</h4>
                        <p className="text-xs text-slate-400 mt-2 line-clamp-3">{scene.contenu_complet}</p>
                      </div>
                    ))}
                    <button className="min-w-[50px] h-[150px] flex items-center justify-center rounded-lg border border-dashed border-slate-700 text-slate-600 hover:text-slate-400 hover:border-slate-500 transition-all">
                      <Plus className="w-6 h-6" />
                    </button>
                  </div>
                </div>
              ))}
               {scenes.length === 0 && (
                  <div className="py-20 text-center text-slate-500">
                    Passez en vue "Livre" pour importer du contenu.
                  </div>
                )}
            </div>
          )}
        </div>

        {/* SIDEBAR (STATS) */}
        <aside className="w-80 hidden xl:block sticky top-24 h-fit space-y-6">
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <h3 className="font-bold text-slate-100 mb-4 flex items-center gap-2">
              <Layout className="w-4 h-4 text-indigo-400" /> Santé du Récit
            </h3>
            
            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-400">Total Scènes</span>
                <span className="font-mono text-white bg-slate-700 px-2 py-0.5 rounded">{scenes.length}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-400">Intrigues détectées</span>
                <span className="font-mono text-white bg-slate-700 px-2 py-0.5 rounded">{Object.keys(swimlanes).length}</span>
              </div>
              
              <div className="h-px bg-slate-700 my-4"></div>
              
              <div className="space-y-2">
                <p className="text-xs text-slate-500 uppercase font-semibold">Répartition</p>
                {Object.entries(swimlanes).map(([name, list]) => (
                  <div key={name} className="flex items-center gap-2 text-xs">
                    <div className="flex-1 bg-slate-700 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-indigo-500 h-full" 
                        style={{ width: `${(list.length / scenes.length) * 100}%` }}
                      ></div>
                    </div>
                    <span className="text-slate-400 w-6 text-right">{list.length}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-indigo-900/20 to-purple-900/20 rounded-xl p-5 border border-indigo-500/20">
            <h4 className="font-semibold text-indigo-300 mb-2 text-sm">Conseil IA</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {scenes.length < 3 
                ? "Commencez par importer vos notes en vrac. Gemini détectera automatiquement les scènes et les intrigues."
                : "Votre intrigue 'Principal' semble dominante. Pensez à enrichir les intrigues secondaires pour plus de profondeur."
              }
            </p>
          </div>
        </aside>

      </main>
    </div>
  );
}