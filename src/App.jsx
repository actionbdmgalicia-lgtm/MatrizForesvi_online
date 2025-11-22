import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Settings, X, Calendar as CalendarIcon, Edit2, List, LayoutGrid, AlertCircle, Cloud, Link as LinkIcon, Loader2, CheckCircle2, Archive, RotateCcw, Trash2, CheckSquare } from 'lucide-react';

// --- IMPORTACIONES DE FIREBASE ---
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getAuth, signInAnonymously } from 'firebase/auth';

// ⚠️ PEGA AQUÍ TUS DATOS DE FIREBASE SI QUIERES SINCRONIZACIÓN ⚠️
const firebaseConfig = {
  apiKey: "AIzaSyAlZ9p8w8QSjK7R5PFPLyVY2gUg0F3niug",
  authDomain: "matrizforesvi.firebaseapp.com",
  projectId: "matrizforesvi",
  storageBucket: "matrizforesvi.firebasestorage.app",
  messagingSenderId: "135308542114",
  appId: "1:135308542114:web:8bd1fc8e4c4107cc3e97fb"
};

// Inicialización segura
let db, auth;
try {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);
  signInAnonymously(auth).catch(() => {}); 
} catch (e) {
  // Modo offline silencioso
}

const App = () => {
  // --- ESTADO INICIAL ---
  const [syncId, setSyncId] = useState(() => localStorage.getItem('matriz_sync_id') || '');
  const [isSyncing, setIsSyncing] = useState(false);
  
  const defaultTasks = [
    { id: 1, title: 'Instalar App', importance: 100, size: 5, completed: false, deadline: new Date().toISOString().split('T')[0] },
    { id: 2, title: 'Tarea Grande y Urgente', importance: 90, size: 9, completed: false, deadline: new Date(Date.now() + 86400000).toISOString().split('T')[0] },
    { id: 3, title: 'Pequeña molestia', importance: 20, size: 2, completed: false, deadline: new Date().toISOString().split('T')[0] },
  ];

  const [tasks, setTasks] = useState(() => {
    const local = localStorage.getItem('matriz_tasks');
    return local ? JSON.parse(local) : defaultTasks;
  });

  const [config, setConfig] = useState(() => {
    const local = localStorage.getItem('matriz_config');
    return local ? JSON.parse(local) : { daysThreshold: 3, importanceThreshold: 50, urgencyMaxDays: 30 };
  });

  // --- ESTADOS UI ---
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewMode, setViewMode] = useState('matrix'); // 'matrix', 'list', 'history'
  const [tempSyncId, setTempSyncId] = useState('');
  
  const today = new Date().toISOString().split('T')[0];
  // Nuevo campo 'size' (1-10) por defecto 5
  const [formData, setFormData] = useState({ title: '', importance: 50, size: 5, deadline: today });

  // --- SINCRONIZACIÓN ---
  useEffect(() => {
    if (!syncId || !db) return;
    setIsSyncing(true);
    const docRef = doc(db, 'matrices', syncId);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      setIsSyncing(false);
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.tasks) setTasks(data.tasks);
        if (data.config) setConfig(data.config);
      } else {
        setDoc(docRef, { tasks, config }, { merge: true });
      }
    });
    return () => unsubscribe();
  }, [syncId]);

  const saveData = (newTasks, newConfig) => {
    if (newTasks) setTasks(newTasks);
    if (newConfig) setConfig(newConfig);
    const tSave = newTasks || tasks;
    const cSave = newConfig || config;
    
    localStorage.setItem('matriz_tasks', JSON.stringify(tSave));
    localStorage.setItem('matriz_config', JSON.stringify(cSave));

    if (syncId && db) {
      setIsSyncing(true);
      setDoc(doc(db, 'matrices', syncId), { tasks: tSave, config: cSave, lastUpdated: new Date().toISOString() }, { merge: true })
        .then(() => setIsSyncing(false));
    }
  };

  // --- HELPERS ---
  const getDaysRemaining = (deadline) => {
    const now = new Date();
    now.setHours(0,0,0,0);
    const target = new Date(deadline);
    target.setHours(0,0,0,0);
    return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  };

  const getQuadrant = (task) => {
    const days = getDaysRemaining(task.deadline);
    const urgent = days <= config.daysThreshold;
    const important = task.importance >= config.importanceThreshold;
    if (important && urgent) return 'q1';
    if (important && !urgent) return 'q2';
    if (!important && urgent) return 'q3';
    return 'q4';
  };

  // --- ACTIONS ---
  const handleSaveTask = () => {
    if (!formData.title.trim()) return;
    let newTasks;
    if (editingId) {
      newTasks = tasks.map(t => t.id === editingId ? { ...t, ...formData } : t);
    } else {
      newTasks = [...tasks, { ...formData, id: Date.now(), completed: false }];
    }
    saveData(newTasks, null);
    closeModal();
  };

  const toggleComplete = (id) => {
    const newTasks = tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
    saveData(newTasks, null);
  };

  const handleDelete = (id) => {
    if(confirm('¿Eliminar definitivamente?')) {
      const newTasks = tasks.filter(t => t.id !== id);
      saveData(newTasks, null);
    }
  };

  const openNewModal = () => { setEditingId(null); setFormData({ title: '', importance: 50, size: 5, deadline: today }); setIsModalOpen(true); };
  const openEditModal = (t) => { setEditingId(t.id); setFormData(t); setIsModalOpen(true); };
  const closeModal = () => { setIsModalOpen(false); setEditingId(null); };

  // --- CONSTANTES VISUALES ---
  const QUADRANT_CONFIG = {
    q1: { label: '¡ACTUAR!', emoji: '💣', color: 'bg-red-500', border: 'border-red-500', bgLight: 'bg-red-50', text: 'text-red-700' },
    q2: { label: 'PLANIFICAR', emoji: '💰', color: 'bg-blue-500', border: 'border-blue-500', bgLight: 'bg-blue-50', text: 'text-blue-700' },
    q3: { label: 'DELEGAR', emoji: '🔥', color: 'bg-orange-500', border: 'border-orange-500', bgLight: 'bg-orange-50', text: 'text-orange-700' },
    q4: { label: 'IGNORAR', emoji: '😴', color: 'bg-gray-400', border: 'border-gray-400', bgLight: 'bg-gray-50', text: 'text-gray-700' },
  };

  // --- COMPONENTE DE BOLA (BUBBLE) ---
  const BubbleTask = ({ task }) => {
    const daysLeft = getDaysRemaining(task.deadline);
    const quadrant = getQuadrant(task);
    const style = QUADRANT_CONFIG[quadrant];
    
    // EJE X: Urgencia (Tiempo). 
    // Izquierda (0%) = Hoy/Pasado. Derecha (100%) = urgencyMaxDays (Futuro lejano)
    // Clampeamos entre 2% y 98% para que no se salgan de la pantalla
    let xPos = (daysLeft / config.urgencyMaxDays) * 100;
    xPos = Math.max(2, Math.min(92, xPos)); 

    // EJE Y: Importancia.
    // Arriba (0%) = 100 Importancia. Abajo (100%) = 0 Importancia.
    let yPos = 100 - task.importance;
    yPos = Math.max(2, Math.min(92, yPos));

    // TAMAÑO: Basado en task.size (1-10)
    // Base 40px, Max 120px
    const sizePx = 40 + (task.size || 5) * 8;

    return (
      <div 
        onClick={() => openEditModal(task)}
        className={`absolute flex flex-col items-center justify-center rounded-full shadow-lg border-2 cursor-pointer hover:scale-110 transition-transform z-10 group ${style.color} ${style.border} bg-opacity-90 backdrop-blur-sm text-white`}
        style={{ 
          left: `${xPos}%`, 
          top: `${yPos}%`, 
          width: `${sizePx}px`, 
          height: `${sizePx}px`,
          transform: 'translate(-0%, -0%)' // Centrar el punto
        }}
      >
        <span className="text-lg drop-shadow-md">{style.emoji}</span>
        {/* Tooltip al pasar el ratón */}
        <div className="absolute -bottom-10 opacity-0 group-hover:opacity-100 bg-slate-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap transition-opacity pointer-events-none z-50">
          {task.title} ({daysLeft}d)
        </div>
        {/* Botón rápido completar */}
        <button 
          onClick={(e) => { e.stopPropagation(); toggleComplete(task.id); }}
          className="absolute -top-1 -right-1 bg-white text-green-600 rounded-full p-0.5 shadow opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <CheckCircle2 size={16} />
        </button>
      </div>
    );
  };

  // Filtrar tareas
  const activeTasks = tasks.filter(t => !t.completed);
  const completedTasks = tasks.filter(t => t.completed);

  return (
    <div className="h-[100dvh] bg-slate-50 font-sans flex flex-col overflow-hidden text-slate-800">
      
      {/* HEADER */}
      <div className="absolute top-4 right-4 z-50 flex gap-2 items-center">
        {syncId && (
          <div className="hidden md:flex items-center gap-1 text-xs font-mono bg-blue-50 text-blue-600 px-2 py-1 rounded-full border border-blue-100 mr-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            {syncId}
          </div>
        )}
        
        <button onClick={() => setIsSyncModalOpen(true)} className={`p-3 rounded-full shadow-sm border ${syncId ? 'bg-blue-50 text-blue-600' : 'bg-white text-slate-400'}`}>
          {isSyncing ? <Loader2 size={24} className="animate-spin"/> : <Cloud size={24}/>}
        </button>

        <div className="h-8 w-px bg-slate-300 mx-1"></div>

        <button onClick={() => setViewMode('matrix')} className={`p-3 rounded-full shadow-sm border ${viewMode === 'matrix' ? 'bg-slate-800 text-white' : 'bg-white text-slate-500'}`}>
          <LayoutGrid size={24} />
        </button>
        <button onClick={() => setViewMode('list')} className={`p-3 rounded-full shadow-sm border ${viewMode === 'list' ? 'bg-slate-800 text-white' : 'bg-white text-slate-500'}`}>
          <List size={24} />
        </button>
        <button onClick={() => setViewMode('history')} className={`p-3 rounded-full shadow-sm border relative ${viewMode === 'history' ? 'bg-slate-800 text-white' : 'bg-white text-slate-500'}`}>
          <Archive size={24} />
          {completedTasks.length > 0 && <span className="absolute top-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></span>}
        </button>
        
        <button onClick={() => setIsConfigOpen(!isConfigOpen)} className="p-3 bg-white rounded-full shadow-sm border text-slate-500 ml-2">
          <Settings size={24} />
        </button>
        <button onClick={openNewModal} className="p-3 bg-indigo-600 text-white rounded-full shadow-lg active:scale-95 transition-transform ml-1 hover:bg-indigo-700">
          <Plus size={24} />
        </button>
      </div>

      {/* TÍTULO SECCIÓN */}
      <div className="absolute top-6 left-6 z-40 pointer-events-none opacity-40">
        <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">
          {viewMode === 'matrix' ? 'Radar de Tareas' : viewMode === 'list' ? 'Lista Activa' : 'Archivo'}
        </h1>
      </div>

      <main className="flex-1 relative w-full h-full overflow-hidden">
        
        {/* --- VISTA MATRIZ (BOLAS) --- */}
        {viewMode === 'matrix' && (
          <div className="w-full h-full relative overflow-hidden bg-slate-100 cursor-crosshair">
            
            {/* 1. Límite Urgencia (Vertical) */}
            <div 
              className="absolute top-0 bottom-0 w-0.5 bg-red-300 border-l border-dashed border-red-400 z-0"
              style={{ left: `${(config.daysThreshold / config.urgencyMaxDays) * 100}%` }}
            >
              <span className="absolute top-2 left-2 text-xs font-bold text-red-400 uppercase">Límite Urgencia</span>
            </div>

            {/* 2. Límite Importancia (INCLINADO 10 GRADOS) */}
            <div 
              className="absolute h-0.5 bg-blue-300 border-t border-dashed border-blue-400 z-0 pointer-events-none"
              style={{ 
                top: `${100 - config.importanceThreshold}%`, 
                left: '-50%',
                width: '200%', 
                transform: 'rotate(-10deg)', 
                transformOrigin: 'center'
              }}
            >
               <span className="absolute top-[-20px] left-[55%] text-xs font-bold text-blue-400 uppercase transform rotate(0)">Límite Importancia</span>
            </div>

            {/* Etiquetas de los ejes */}
            <div className="absolute bottom-2 left-4 text-xs font-bold text-slate-400">HOY (Urgente)</div>
            <div className="absolute bottom-2 right-4 text-xs font-bold text-slate-400">FUTURO (No Urgente)</div>
            <div className="absolute top-4 left-2 text-xs font-bold text-slate-400 -rotate-90 origin-left">IMPORTANTE</div>
            <div className="absolute bottom-12 left-2 text-xs font-bold text-slate-400 -rotate-90 origin-left">TRIVIAL</div>

            {/* Renderizar Bolas */}
            {activeTasks.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-400 font-medium pointer-events-none">
                Toca + para añadir tareas al radar
              </div>
            )}
            {activeTasks.map(task => <BubbleTask key={task.id} task={task} />)}
          </div>
        )}

        {/* --- VISTA LISTA --- */}
        {viewMode === 'list' && (
          <div className="h-full overflow-y-auto p-6 pt-20 pb-24">
            <div className="max-w-2xl mx-auto space-y-8">
              {['q1', 'q2', 'q3', 'q4'].map(q => {
                const qTasks = activeTasks.filter(t => getQuadrant(t) === q).sort((a,b) => new Date(a.deadline) - new Date(b.deadline));
                if (qTasks.length === 0) return null;
                const style = QUADRANT_CONFIG[q];

                return (
                  <div key={q} className="animate-in slide-in-from-bottom-4">
                    <h3 className={`flex items-center gap-2 text-lg font-bold mb-3 pb-2 border-b-2 ${style.border} ${style.text}`}>
                      <span className="text-2xl">{style.emoji}</span> {style.label}
                      <span className="ml-auto text-xs bg-white px-2 py-1 rounded-full border text-slate-500">{qTasks.length}</span>
                    </h3>
                    <div className="space-y-2">
                      {qTasks.map(t => (
                        <div key={t.id} className="bg-white p-4 rounded-lg border border-slate-100 shadow-sm flex items-center justify-between group">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-800">{t.title}</span>
                              {t.size > 7 && <span className="text-[10px] bg-slate-100 px-1 rounded text-slate-500">Grande</span>}
                            </div>
                            <div className="flex gap-3 mt-1 text-xs text-slate-500">
                              <span className="flex items-center gap-1"><CalendarIcon size={12}/> {getDaysRemaining(t.deadline)}d</span>
                              <span className="flex items-center gap-1"><AlertCircle size={12}/> {t.importance}%</span>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => toggleComplete(t.id)} className="p-2 rounded-full bg-green-50 text-green-600 hover:bg-green-100" title="Completar"><CheckCircle2 size={18}/></button>
                            <button onClick={() => openEditModal(t)} className="p-2 rounded-full bg-slate-50 text-slate-500 hover:bg-slate-100"><Edit2 size={18}/></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              {activeTasks.length === 0 && <p className="text-center text-slate-400 mt-20">Todo limpio. ¡Buen trabajo!</p>}
            </div>
          </div>
        )}

        {/* --- VISTA HISTORIAL --- */}
        {viewMode === 'history' && (
          <div className="h-full overflow-y-auto p-6 pt-20 pb-24 bg-slate-50">
            <div className="max-w-2xl mx-auto">
              <h2 className="text-lg font-bold text-slate-400 mb-4 uppercase tracking-widest border-b pb-2">Archivo de Completadas</h2>
              <div className="space-y-2">
                {completedTasks.map(t => (
                  <div key={t.id} className="bg-slate-100 p-4 rounded-lg flex items-center justify-between opacity-75 hover:opacity-100 transition-opacity">
                    <div>
                      <span className="font-medium text-slate-600 line-through decoration-slate-400">{t.title}</span>
                      <p className="text-xs text-slate-400">Importancia: {t.importance}%</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => toggleComplete(t.id)} className="p-2 text-blue-500 hover:bg-blue-50 rounded-full" title="Restaurar"><RotateCcw size={18}/></button>
                      <button onClick={() => handleDelete(t.id)} className="p-2 text-red-400 hover:bg-red-50 rounded-full" title="Eliminar"><Trash2 size={18}/></button>
                    </div>
                  </div>
                ))}
                {completedTasks.length === 0 && <p className="text-center text-slate-300 italic mt-10">No hay tareas completadas aún.</p>}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODALES */}
      {isConfigOpen && (
        <div className="absolute top-20 right-4 z-50 w-72 bg-white p-5 rounded-xl shadow-xl border border-slate-100 animate-in slide-in-from-top-2">
          <h3 className="text-xs font-bold text-slate-400 uppercase mb-4">Ajustes del Radar</h3>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold block mb-1">Límite Días (Urgencia)</label>
              <input type="range" min="0" max="30" value={config.daysThreshold} onChange={(e) => saveData(null, {...config, daysThreshold: Number(e.target.value)})} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-800"/>
              <div className="text-right text-xs font-mono">{config.daysThreshold}d</div>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Límite Importancia</label>
              <input type="range" min="0" max="100" value={config.importanceThreshold} onChange={(e) => saveData(null, {...config, importanceThreshold: Number(e.target.value)})} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-800"/>
              <div className="text-right text-xs font-mono">{config.importanceThreshold}%</div>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Escala de Tiempo (Zoom X)</label>
              <input type="range" min="7" max="90" value={config.urgencyMaxDays} onChange={(e) => saveData(null, {...config, urgencyMaxDays: Number(e.target.value)})} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-800"/>
              <div className="text-right text-xs font-mono">{config.urgencyMaxDays}d visualizados</div>
            </div>
          </div>
        </div>
      )}

      {isSyncModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h2 className="font-bold text-slate-800 text-lg mb-2 flex items-center gap-2"><Cloud className="text-blue-500"/> Sincronización</h2>
            <p className="text-sm text-slate-500 mb-4">Usa el mismo ID en todos tus dispositivos.</p>
            {syncId ? (
               <div className="bg-green-50 p-4 rounded-lg mb-4 border border-green-100 text-center">
                 <p className="text-green-800 font-bold text-xl tracking-widest">{syncId}</p>
                 <button onClick={() => { setSyncId(''); localStorage.removeItem('matriz_sync_id'); }} className="text-xs text-red-500 underline mt-2">Desconectar</button>
               </div>
            ) : (
              <>
                <input autoFocus type="text" value={tempSyncId} onChange={(e) => setTempSyncId(e.target.value)} className="block w-full p-3 mb-4 bg-slate-50 border border-slate-200 rounded-lg text-center text-lg font-mono uppercase tracking-widest" placeholder="ID-SECRETO" />
                <button onClick={() => { 
                  const id = tempSyncId.trim().toUpperCase().replace(/\s+/g, '-'); 
                  setSyncId(id); 
                  localStorage.setItem('matriz_sync_id', id);
                  setIsSyncModalOpen(false);
                }} disabled={!tempSyncId.trim()} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl shadow-lg">Conectar Nube</button>
              </>
            )}
            <button onClick={() => setIsSyncModalOpen(false)} className="w-full mt-2 py-3 rounded-xl text-slate-500 font-medium">Cerrar</button>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl ring-1 ring-slate-900/5">
            <h2 className="font-black text-slate-800 text-xl mb-6">{editingId ? 'Editar' : 'Nueva'} Tarea</h2>
            <div className="space-y-6">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase ml-1">Título</label>
                <input autoFocus type="text" value={formData.title} onChange={(e) => setFormData({...formData, title: e.target.value})} className="block w-full text-lg border-b-2 border-slate-200 focus:border-slate-900 outline-none py-2 bg-transparent" placeholder="Ej: Pagar impuestos" />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase ml-1">Fecha Límite</label>
                  <input type="date" value={formData.deadline} onChange={(e) => setFormData({...formData, deadline: e.target.value})} className="w-full p-3 bg-slate-50 rounded-xl text-sm outline-none" />
                </div>
                 <div>
                  <label className="text-xs font-bold text-slate-400 uppercase ml-1">Tamaño ({formData.size})</label>
                  <div className="flex items-center gap-2 h-[46px]">
                    <span className="text-xs">S</span>
                    <input type="range" min="1" max="10" step="1" value={formData.size} onChange={(e) => setFormData({...formData, size: Number(e.target.value)})} className="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
                    <span className="text-lg font-bold">XL</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl">
                <div className="flex justify-between mb-2"><label className="text-xs font-bold text-slate-400 uppercase">Importancia</label><span className="font-mono font-bold text-slate-700">{formData.importance}%</span></div>
                <input type="range" min="0" max="100" value={formData.importance} onChange={(e) => setFormData({...formData, importance: Number(e.target.value)})} className="w-full h-3 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-900" />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>Trivial</span><span>Vital</span></div>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={closeModal} className="flex-1 py-3.5 rounded-2xl text-slate-500 font-bold bg-slate-100 hover:bg-slate-200">Cancelar</button>
                <button onClick={handleSaveTask} disabled={!formData.title.trim()} className="flex-[2] bg-slate-900 text-white font-bold py-3.5 rounded-2xl shadow-xl hover:scale-[1.02] transition-transform disabled:opacity-50 disabled:scale-100">Guardar Misión</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;