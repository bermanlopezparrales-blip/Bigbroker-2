import React, { useState, useEffect, useRef } from 'react';
import {
  HardDrive,
  Folder,
  FileText,
  Upload,
  RefreshCw,
  Trash2,
  ExternalLink,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  FileImage,
  File,
  X,
  Cloud,
  Copy,
  Mail,
  Send,
  Check,
  Download,
  Key,
  ShieldCheck,
  LogOut,
  ChevronRight,
  ArrowLeft,
} from 'lucide-react';
import {
  listServerDriveFiles,
  uploadFileToServerDrive,
  createServerDriveFolder,
  deleteServerDriveFile,
  getServerDriveStatus,
  saveServerDriveConfig,
  disconnectServerDrive,
  GoogleDriveFile,
  ServerGoogleDriveStatus,
} from '../../services/googleDriveService';

interface ServerCloudFile {
  name: string;
  url: string;
  sizeKb: number;
  createdAt: string;
  isImage: boolean;
  isPdf: boolean;
}

interface GoogleDriveManagerProps {
  onClose?: () => void;
  targetPropertyName?: string;
}

function translateDriveOAuthError(rawError: string): string {
  const clean = rawError.trim();
  if (clean === 'missing_credentials') {
    return 'Primero ingresa y guarda el Client ID y Client Secret OAuth 2.0 de Google Cloud para conectar.';
  }
  if (clean === 'access_denied') {
    return 'Autorización cancelada en la pantalla de permisos de Google.';
  }
  if (clean === 'invalid_state') {
    return 'La sesión de autorización OAuth expiró o no es válida. Vuelve a hacer clic en Conectar Google Drive.';
  }
  if (clean === 'no_refresh_token') {
    return 'Google no devolvió un token permanente (refresh_token). Verifica tu configuración OAuth e intenta autorizar de nuevo.';
  }
  return `No se pudo completar la conexión con Google Drive: ${clean}`;
}

export const GoogleDriveManager: React.FC<GoogleDriveManagerProps> = ({
  onClose,
  targetPropertyName,
}) => {
  const [activeTab, setActiveTab] = useState<'server' | 'drive'>('server');

  // Google Drive Permanent OAuth state
  const [driveStatus, setDriveStatus] = useState<ServerGoogleDriveStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState<boolean>(false);
  const [files, setFiles] = useState<GoogleDriveFile[]>([]);
  const [folderStack, setFolderStack] = useState<Array<{ id: string; name: string }>>([
    { id: 'root', name: 'Mi Unidad' },
  ]);
  const [loading, setLoading] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [disconnecting, setDisconnecting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Credentials form state
  const [isEditingConfig, setIsEditingConfig] = useState<boolean>(false);
  const [clientIdInput, setClientIdInput] = useState<string>('');
  const [clientSecretInput, setClientSecretInput] = useState<string>('');
  const [copiedUri, setCopiedUri] = useState<boolean>(false);
  const [copiedDriveFileId, setCopiedDriveFileId] = useState<string | null>(null);

  // Folder creation state
  const [isCreatingFolder, setIsCreatingFolder] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>(
    targetPropertyName ? `Expediente - ${targetPropertyName}` : ''
  );

  // Server Cloud State
  const [serverFiles, setServerFiles] = useState<ServerCloudFile[]>([]);
  const [loadingServerFiles, setLoadingServerFiles] = useState<boolean>(false);
  const [uploadingServerFile, setUploadingServerFile] = useState<boolean>(false);
  const [copiedFileUrl, setCopiedFileUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const serverFileInputRef = useRef<HTMLInputElement>(null);

  const currentFolder = folderStack[folderStack.length - 1] || { id: 'root', name: 'Mi Unidad' };
  const currentFolderId = currentFolder.id;

  const loadServerFiles = async () => {
    setLoadingServerFiles(true);
    try {
      const res = await fetch('/api/cloud/files');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.files)) {
          setServerFiles(data.files);
        }
      }
    } catch (err) {
      console.warn('Error al cargar archivos de la nube local:', err);
    } finally {
      setLoadingServerFiles(false);
    }
  };

  const loadDriveStatus = async (preserveBanner = false) => {
    setLoadingStatus(true);
    try {
      const status = await getServerDriveStatus();
      setDriveStatus(status);
      if (status.clientId) {
        setClientIdInput((prev) => prev || status.clientId);
      }
      if (!preserveBanner && status.lastError && !status.connected) {
        setError(status.lastError);
      }
    } catch (err: any) {
      console.warn('Error consultando estado de Google Drive:', err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const loadDriveFiles = async (folderIdOverride?: string, queryOverride?: string) => {
    setLoading(true);
    setError(null);
    try {
      const targetFolder = folderIdOverride ?? currentFolderId;
      const effectiveQuery = queryOverride !== undefined ? queryOverride : searchQuery;
      const driveFiles = await listServerDriveFiles({
        searchQuery: effectiveQuery.trim() || undefined,
        folderId: effectiveQuery.trim() ? undefined : targetFolder,
      });
      setFiles(driveFiles);
    } catch (err: any) {
      console.error('Error loading Google Drive files:', err);
      const msg = err?.message || 'Error al obtener los archivos de Google Drive.';
      setError(msg);
      if (/revocada|expir|no est[aá] conectado/i.test(msg)) {
        loadDriveStatus(true);
      }
    } finally {
      setLoading(false);
    }
  };

  // Mount: check OAuth callback query params, load server files & Drive status
  useEffect(() => {
    let hadCallbackBanner = false;
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      const driveConnected = url.searchParams.get('drive_connected');
      const driveError = url.searchParams.get('drive_error');
      const crmTab = url.searchParams.get('crm_tab');

      if (crmTab === 'drive') {
        setActiveTab('drive');
      }

      if (driveConnected === '1') {
        hadCallbackBanner = true;
        setActiveTab('drive');
        setSuccessMessage(
          '✅ Google Drive conectado de forma permanente (auto-renovación de sesión activa sin popups).'
        );
        setTimeout(() => setSuccessMessage(null), 7000);
      } else if (driveError) {
        hadCallbackBanner = true;
        setActiveTab('drive');
        setError(translateDriveOAuthError(driveError));
      }

      if (driveConnected || driveError || crmTab) {
        url.searchParams.delete('drive_connected');
        url.searchParams.delete('drive_error');
        url.searchParams.delete('crm_tab');
        const nextUrl = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    }

    loadServerFiles();
    loadDriveStatus(hadCallbackBanner);
  }, []);

  // Load Drive files whenever connected & Drive tab is active or folder changes
  useEffect(() => {
    if (driveStatus?.connected && activeTab === 'drive') {
      loadDriveFiles();
    }
  }, [driveStatus?.connected, activeTab, currentFolderId]);

  const handleUploadServerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    setUploadingServerFile(true);
    setError(null);

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        const reader = new FileReader();
        await new Promise<void>((resolve, reject) => {
          reader.onload = async () => {
            try {
              const res = await fetch('/api/upload/document', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  file: reader.result,
                  name: file.name,
                  tipo: 'expediente',
                }),
              });
              if (res.ok) {
                resolve();
              } else {
                reject(new Error('Fallo al subir archivo'));
              }
            } catch (err) {
              reject(err);
            }
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      setSuccessMessage(`${selectedFiles.length} archivo(s) guardado(s) exitosamente en la nube SSD.`);
      setTimeout(() => setSuccessMessage(null), 4000);
      await loadServerFiles();
    } catch (err: any) {
      setError(err?.message || 'Error al guardar archivo en la nube del servidor.');
    } finally {
      setUploadingServerFile(false);
      if (serverFileInputRef.current) serverFileInputRef.current.value = '';
    }
  };

  const handleDeleteServerFile = async (fileName: string) => {
    if (!window.confirm(`¿Está seguro de eliminar permanentemente "${fileName}"?`)) return;

    try {
      const res = await fetch(`/api/cloud/files/${encodeURIComponent(fileName)}`, { method: 'DELETE' });
      if (res.ok) {
        setServerFiles((prev) => prev.filter((f) => f.name !== fileName));
        setSuccessMessage(`Archivo "${fileName}" eliminado.`);
        setTimeout(() => setSuccessMessage(null), 3000);
      }
    } catch (err) {
      console.warn('Error al eliminar archivo:', err);
    }
  };

  const handleCopyLink = (fileUrl: string) => {
    const fullUrl = `${window.location.origin}${fileUrl}`;
    navigator.clipboard.writeText(fullUrl).then(() => {
      setCopiedFileUrl(fileUrl);
      setTimeout(() => setCopiedFileUrl(null), 2500);
    });
  };

  const handleShareWhatsApp = (file: ServerCloudFile) => {
    const fullUrl = `${window.location.origin}${file.url}`;
    const text = encodeURIComponent(
      `Estimado cliente/colega, le comparto el documento digital:\n📄 *${file.name}* (${file.sizeKb} KB)\n🔗 Enlace directo de descarga: ${fullUrl}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareEmail = (file: ServerCloudFile) => {
    const fullUrl = `${window.location.origin}${file.url}`;
    const subject = encodeURIComponent(`Documento Digital: ${file.name}`);
    const body = encodeURIComponent(
      `Le comparto el siguiente documento digital:\n\nArchivo: ${file.name} (${file.sizeKb} KB)\nEnlace directo de descarga: ${fullUrl}\n\nQuedamos a su disposición.`
    );
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&su=${subject}&body=${body}`;
    const opened = window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.href = `mailto:?subject=${subject}&body=${body}`;
    }
  };

  const expectedRedirectUri =
    driveStatus?.redirectUri ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}/api/google-drive/oauth/callback`
      : '/api/google-drive/oauth/callback');

  const handleCopyRedirectUri = () => {
    navigator.clipboard.writeText(expectedRedirectUri).then(() => {
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 2500);
    });
  };

  const handleSaveCredentials = async (connectAfter: boolean) => {
    const trimmedId = clientIdInput.trim();
    const trimmedSecret = clientSecretInput.trim();
    if (!trimmedId) {
      setError('Ingresa el Client ID OAuth de Google Cloud (.apps.googleusercontent.com).');
      return;
    }

    setSavingConfig(true);
    setError(null);
    try {
      const updated = await saveServerDriveConfig({
        clientId: trimmedId,
        clientSecret: trimmedSecret || undefined,
      });
      setDriveStatus(updated);
      setClientSecretInput('');
      setIsEditingConfig(false);

      if (connectAfter) {
        window.location.href = '/api/google-drive/oauth/start?returnTab=drive';
        return;
      }

      setSuccessMessage(
        'Credenciales OAuth guardadas. Haz clic en "Conectar Google Drive (Permanente)" para autorizar tu cuenta.'
      );
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      setError(err?.message || 'Error al guardar las credenciales OAuth.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleStartPermanentOAuth = () => {
    setError(null);
    window.location.href = '/api/google-drive/oauth/start?returnTab=drive';
  };

  const handleDisconnectDrive = async () => {
    if (!window.confirm('¿Deseas desconectar esta cuenta de Google Drive?')) return;
    setDisconnecting(true);
    setError(null);
    try {
      await disconnectServerDrive();
      setFiles([]);
      setFolderStack([{ id: 'root', name: 'Mi Unidad' }]);
      await loadDriveStatus(true);
      setSuccessMessage('Cuenta de Google Drive desconectada correctamente.');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err?.message || 'Error al desconectar Google Drive.');
    } finally {
      setDisconnecting(false);
    }
  };

  const handleDriveFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    setUploading(true);
    setError(null);
    try {
      const targetParent = currentFolderId === 'root' ? undefined : currentFolderId;
      for (let i = 0; i < selectedFiles.length; i++) {
        await uploadFileToServerDrive(selectedFiles[i], targetParent);
      }
      setSuccessMessage(`${selectedFiles.length} archivo(s) subido(s) a Google Drive con éxito.`);
      setTimeout(() => setSuccessMessage(null), 4000);
      await loadDriveFiles();
    } catch (err: any) {
      setError(err?.message || 'Error al subir el archivo a Google Drive.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const targetParent = currentFolderId === 'root' ? undefined : currentFolderId;
      await createServerDriveFolder(newFolderName.trim(), targetParent);
      setNewFolderName('');
      setIsCreatingFolder(false);
      setSuccessMessage('Carpeta de expediente creada exitosamente en Google Drive.');
      setTimeout(() => setSuccessMessage(null), 4000);
      await loadDriveFiles();
    } catch (err: any) {
      setError(err?.message || 'Error al crear la carpeta en Google Drive.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDriveFile = async (fileId: string, fileName: string) => {
    if (!window.confirm(`¿Está seguro de eliminar "${fileName}" de Google Drive?`)) return;

    setLoading(true);
    setError(null);
    try {
      await deleteServerDriveFile(fileId);
      setSuccessMessage(`Archivo "${fileName}" eliminado de Google Drive.`);
      setTimeout(() => setSuccessMessage(null), 3000);
      await loadDriveFiles();
    } catch (err: any) {
      setError(err?.message || 'Error al eliminar el archivo de Google Drive.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDriveFolder = (folder: GoogleDriveFile) => {
    setSearchQuery('');
    setFolderStack((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const handleNavigateBreadcrumb = (index: number) => {
    setSearchQuery('');
    setFolderStack((prev) => prev.slice(0, index + 1));
  };

  const handleCopyDriveLink = (file: GoogleDriveFile) => {
    const link = file.webViewLink || file.webContentLink;
    if (!link) return;
    navigator.clipboard.writeText(link).then(() => {
      setCopiedDriveFileId(file.id);
      setTimeout(() => setCopiedDriveFileId(null), 2500);
    });
  };

  const handleShareDriveWhatsApp = (file: GoogleDriveFile) => {
    const link = file.webViewLink || file.webContentLink;
    if (!link) return;
    const text = encodeURIComponent(
      `Estimado cliente/colega, le comparto el archivo en Google Drive:\n📄 *${file.name}*\n🔗 Enlace directo: ${link}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const filteredServerFiles = serverFiles.filter((f) => {
    if (!searchQuery.trim()) return true;
    return f.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const showConfigForm = !driveStatus?.configured || isEditingConfig;

  return (
    <div className="bg-[#0A0A0A] rounded-2xl border border-white/10 shadow-2xl p-4 sm:p-6 w-full text-white max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37]">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif-luxury text-lg sm:text-xl text-white font-medium flex items-center gap-2 flex-wrap">
              Gestor de Archivos &amp; Nube Digital
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00FF88]/10 text-[#00FF88] border border-[#00FF88]/30 font-sans uppercase font-bold tracking-wider">
                Almacenamiento Activo
              </span>
            </h3>
            <p className="text-xs text-white/50">
              Expedientes, planos catastrados, escrituras, fotos y contratos con despacho rápido por WhatsApp y Correo
            </p>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            type="button"
            className="p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/5 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Selector de Pestañas: Nube Servidor SSD vs Google Drive */}
      <div className="flex border-b border-white/10 mb-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab('server');
            setError(null);
          }}
          className={`flex-1 py-3 px-4 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 border-b-2 transition cursor-pointer ${
            activeTab === 'server'
              ? 'border-[#00FF88] text-white bg-white/5'
              : 'border-transparent text-white/50 hover:text-white'
          }`}
        >
          <Cloud className="w-4 h-4 text-[#00FF88]" />
          <span>Nube Servidor SSD (Sin Restricciones)</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#00FF88]/20 text-[#00FF88] font-bold">
            {serverFiles.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('drive');
            setError(null);
          }}
          className={`flex-1 py-3 px-4 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 border-b-2 transition cursor-pointer ${
            activeTab === 'drive'
              ? 'border-[#D4AF37] text-white bg-white/5'
              : 'border-transparent text-white/50 hover:text-white'
          }`}
        >
          <HardDrive className="w-4 h-4 text-[#D4AF37]" />
          <span>Google Drive Workspace</span>
          {driveStatus?.connected && (
            <span className="w-2 h-2 rounded-full bg-[#00FF88]" title="Conectado permanentemente"></span>
          )}
        </button>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-2 animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="whitespace-pre-line">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-white/50 hover:text-white text-xs underline cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* PESTAÑA 1: NUBE DEL SERVIDOR SSD */}
      {activeTab === 'server' && (
        <div className="space-y-4">
          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white/[0.02] p-3 rounded-xl border border-white/5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar archivos en la nube del servidor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#050505] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-[#00FF88] outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadServerFiles}
                disabled={loadingServerFiles}
                className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white/60 hover:text-white transition cursor-pointer"
                title="Actualizar lista"
              >
                <RefreshCw className={`w-4 h-4 ${loadingServerFiles ? 'animate-spin' : ''}`} />
              </button>

              <label className="flex items-center gap-1.5 bg-[#00FF88] hover:bg-[#00E077] text-black px-4 py-2 rounded-xl text-xs font-bold transition shadow-sm cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingServerFile ? 'Subiendo...' : 'Subir a la Nube'}</span>
                <input
                  ref={serverFileInputRef}
                  type="file"
                  multiple
                  onChange={handleUploadServerFile}
                  disabled={uploadingServerFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Files List */}
          <div className="bg-[#050505] rounded-xl border border-white/10 overflow-hidden">
            {loadingServerFiles ? (
              <div className="p-8 text-center text-white/40 flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-[#00FF88]" />
                <span className="text-xs">Cargando expedientes del servidor...</span>
              </div>
            ) : filteredServerFiles.length === 0 ? (
              <div className="p-8 text-center text-white/40">
                <Cloud className="w-8 h-8 mx-auto mb-2 opacity-30 text-[#00FF88]" />
                <p className="text-xs">No hay archivos en la nube del servidor.</p>
                <p className="text-[11px] text-white/30 mt-1">
                  Haga clic en &quot;Subir a la Nube&quot; para cargar planos, PDFs de propiedades o contratos.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {filteredServerFiles.map((file) => (
                  <div
                    key={file.name}
                    className="p-3 sm:p-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                        {file.isPdf ? (
                          <FileText className="w-4 h-4 text-rose-400" />
                        ) : file.isImage ? (
                          <FileImage className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <File className="w-4 h-4 text-white/60" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate max-w-xs sm:max-w-md">
                          {file.name}
                        </p>
                        <p className="text-[10px] text-white/40">
                          {file.sizeKb} KB • {new Date(file.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    {/* Acciones Rápidas */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyLink(file.url)}
                        title="Copiar enlace directo"
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer text-[10px] flex items-center gap-1"
                      >
                        {copiedFileUrl === file.url ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#00FF88]" />
                            <span className="hidden sm:inline text-[#00FF88]">Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Enlace</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShareWhatsApp(file)}
                        title="Enviar por WhatsApp"
                        className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShareEmail(file)}
                        title="Enviar por Gmail / Correo"
                        className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/20 transition cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </button>

                      <a
                        href={file.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        title="Descargar o Abrir"
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => handleDeleteServerFile(file.name)}
                        title="Eliminar archivo"
                        className="p-1.5 text-white/40 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA 2: GOOGLE DRIVE PERMANENTE (OAuth 2.0 Servidor) */}
      {activeTab === 'drive' && (
        <div>
          {loadingStatus && !driveStatus ? (
            <div className="p-10 text-center text-white/50 flex items-center justify-center gap-2 bg-white/[0.02] border border-white/5 rounded-2xl">
              <RefreshCw className="w-4 h-4 animate-spin text-[#D4AF37]" />
              <span className="text-xs">Verificando conexión OAuth de Google Drive...</span>
            </div>
          ) : !driveStatus?.connected ? (
            <div className="p-5 sm:p-7 bg-white/[0.02] border border-white/10 rounded-2xl space-y-5">
              {/* Header Tarjeta */}
              <div className="text-center max-w-xl mx-auto">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] mb-3">
                  <HardDrive className="w-7 h-7" />
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[#00FF88] text-[10px] font-bold uppercase tracking-wider mb-2">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Sin Popups · Sin Firebase</span>
                </div>
                <h4 className="font-serif-luxury text-lg sm:text-xl text-white font-medium mb-1">
                  Conexión Permanente con Google Drive (Sin Popups · Sin Firebase)
                </h4>
                <p className="text-xs text-white/60 leading-relaxed">
                  Vincula directamente el proyecto mediante OAuth 2.0 en el servidor con renovación automática de sesión (refresh token). No expira cada hora ni depende de ventanas emergentes.
                </p>
              </div>

              {/* URI de Redireccionamiento Autorizado */}
              <div className="bg-[#050505] border border-[#D4AF37]/25 rounded-xl p-3.5 space-y-2 max-w-2xl mx-auto">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-[#D4AF37] uppercase tracking-wider">
                    URI de redireccionamiento autorizado (Google Cloud Console)
                  </span>
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline font-semibold"
                  >
                    <span>Abrir Credenciales en Google Cloud</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-black/70 border border-white/10 rounded-lg px-3 py-2 text-[11px] text-emerald-300 font-mono truncate">
                    {expectedRedirectUri}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyRedirectUri}
                    className="px-3 py-2 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    {copiedUri ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#00FF88]" />
                        <span className="text-[#00FF88]">¡URI Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar URI</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Guía corta 3 pasos */}
                <ol className="text-[11px] text-white/60 space-y-1 pt-1 list-decimal list-inside leading-relaxed">
                  <li>
                    En Google Cloud Console → <strong>Credenciales</strong>, crea un <strong>ID de cliente de OAuth 2.0</strong> de tipo <strong>Aplicación web</strong>.
                  </li>
                  <li>
                    Pega el URI de arriba en <strong>URIs de redireccionamiento autorizados</strong> (y en Pantalla de consentimiento publica la app o añade tu Gmail en Usuarios de prueba).
                  </li>
                  <li>
                    Copia el <strong>Client ID</strong> y el <strong>Client Secret</strong> aquí abajo y autoriza tu cuenta con un clic.
                  </li>
                </ol>
              </div>

              {/* Formulario de Credenciales o Vista Lista para Conectar */}
              {showConfigForm ? (
                <div className="max-w-2xl mx-auto bg-black/40 border border-white/10 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Configuración OAuth 2.0 de esta instancia
                    </span>
                    {driveStatus?.configured && (
                      <button
                        type="button"
                        onClick={() => setIsEditingConfig(false)}
                        className="text-[11px] text-white/50 hover:text-white underline cursor-pointer"
                      >
                        Cancelar edición
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-white/70 block">
                        Client ID OAuth 2.0
                      </label>
                      <input
                        type="text"
                        placeholder="1234567890-xxxx.apps.googleusercontent.com"
                        value={clientIdInput}
                        onChange={(e) => setClientIdInput(e.target.value)}
                        className="w-full bg-[#050505] border border-white/15 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white font-mono outline-none placeholder:text-white/25"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-white/70 block">
                        Client Secret
                      </label>
                      <input
                        type="password"
                        placeholder={
                          driveStatus?.hasClientSecret
                            ? '•••••••• (guardado - dejar vacío para conservar)'
                            : 'GOCSPX-...'
                        }
                        value={clientSecretInput}
                        onChange={(e) => setClientSecretInput(e.target.value)}
                        className="w-full bg-[#050505] border border-white/15 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white font-mono outline-none placeholder:text-white/25"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleSaveCredentials(false)}
                      disabled={savingConfig}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
                    >
                      {savingConfig ? 'Guardando...' : 'Guardar Credenciales'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSaveCredentials(true)}
                      disabled={savingConfig}
                      className="inline-flex items-center gap-2 bg-[#D4AF37] hover:bg-[#E5C158] text-black font-extrabold text-xs sm:text-sm py-2.5 px-5 rounded-xl shadow-lg transition cursor-pointer disabled:opacity-50"
                    >
                      <HardDrive className="w-4 h-4" />
                      <span>Guardar y Conectar Google Drive</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('server')}
                      className="inline-flex items-center gap-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-[#00FF88] border border-[#00FF88]/30 font-bold text-xs sm:text-sm py-2.5 px-4 rounded-xl transition cursor-pointer"
                    >
                      <Cloud className="w-4 h-4" />
                      <span>Usar Nube SSD Servidor</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="max-w-2xl mx-auto text-center space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white/75 font-mono">
                    <Key className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Client ID configurado: {driveStatus?.clientIdMasked}</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleStartPermanentOAuth}
                      className="inline-flex items-center gap-2 bg-[#D4AF37] hover:bg-[#E5C158] text-black font-extrabold text-xs sm:text-sm py-2.5 px-5 rounded-xl shadow-lg transition active:scale-95 cursor-pointer"
                    >
                      <HardDrive className="w-4 h-4" />
                      <span>Conectar Google Drive (Permanente)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsEditingConfig(true)}
                      className="inline-flex items-center gap-1.5 bg-white/5 hover:bg-white/10 border border-white/15 text-white/80 font-semibold text-xs py-2.5 px-4 rounded-xl transition cursor-pointer"
                    >
                      <Key className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Editar Credenciales OAuth</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('server')}
                      className="inline-flex items-center gap-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-[#00FF88] border border-[#00FF88]/30 font-bold text-xs sm:text-sm py-2.5 px-4 rounded-xl transition cursor-pointer"
                    >
                      <Cloud className="w-4 h-4" />
                      <span>Usar Nube SSD Servidor</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Barra de Estado Permanente Conectado */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#00FF88]/15 border border-[#00FF88]/30 flex items-center justify-center text-[#00FF88] shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-white truncate">
                        {driveStatus.connectedEmail || driveStatus.connectedName || 'Cuenta Google Conectada'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 font-bold">
                        Conexión Permanente · Auto-Renovación Activa
                      </span>
                    </div>
                    {driveStatus.lastRefreshedAt && (
                      <p className="text-[10px] text-white/50">
                        Última verificación de sesión: {new Date(driveStatus.lastRefreshedAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadDriveFiles()}
                    disabled={loading}
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition cursor-pointer"
                    title="Refrescar archivos de Google Drive"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={handleDisconnectDrive}
                    disabled={disconnecting}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{disconnecting ? 'Desconectando...' : 'Desconectar'}</span>
                  </button>
                </div>
              </div>

              {/* Action Bar & Search */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white/[0.02] p-3 rounded-xl border border-white/5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar en Google Drive..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && loadDriveFiles()}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-[#D4AF37] outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadDriveFiles()}
                    className="px-3 py-2 bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 rounded-xl text-xs font-medium transition cursor-pointer"
                  >
                    Buscar
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsCreatingFolder(true)}
                    className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 text-white border border-white/10 px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span className="hidden sm:inline">Nueva Carpeta</span>
                  </button>

                  <label className="flex items-center gap-1.5 bg-[#D4AF37] hover:bg-[#E5C158] text-black px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-sm cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Subiendo...' : 'Subir Archivo'}</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      onChange={handleDriveFileUpload}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Breadcrumbs de Carpetas */}
              {folderStack.length > 1 && !searchQuery.trim() && (
                <div className="flex items-center gap-1.5 flex-wrap bg-white/[0.02] px-3 py-2 rounded-xl border border-white/5 text-xs">
                  <button
                    type="button"
                    onClick={() => handleNavigateBreadcrumb(folderStack.length - 2)}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 flex items-center gap-1 transition cursor-pointer mr-1"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Volver</span>
                  </button>
                  {folderStack.map((crumb, idx) => (
                    <React.Fragment key={crumb.id}>
                      {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-white/30" />}
                      <button
                        type="button"
                        onClick={() => handleNavigateBreadcrumb(idx)}
                        className={`px-2 py-0.5 rounded transition cursor-pointer ${
                          idx === folderStack.length - 1
                            ? 'text-[#D4AF37] font-bold bg-[#D4AF37]/10'
                            : 'text-white/60 hover:text-white'
                        }`}
                      >
                        {crumb.name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}

              {isCreatingFolder && (
                <form
                  onSubmit={handleCreateFolder}
                  className="p-3 bg-white/[0.03] border border-[#D4AF37]/30 rounded-xl flex items-center gap-2"
                >
                  <Folder className="w-4 h-4 text-[#D4AF37]" />
                  <input
                    type="text"
                    placeholder="Nombre de la carpeta de expediente..."
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    className="flex-1 bg-transparent border-none text-xs text-white focus:outline-none placeholder:text-white/30"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={loading || !newFolderName.trim()}
                    className="px-3 py-1 bg-[#D4AF37] text-black font-semibold rounded-lg text-xs disabled:opacity-50 cursor-pointer"
                  >
                    Crear
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCreatingFolder(false)}
                    className="px-2 py-1 text-white/50 hover:text-white text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                </form>
              )}

              {/* Lista de Archivos de Google Drive */}
              <div className="bg-[#050505] rounded-xl border border-white/10 overflow-hidden">
                {loading ? (
                  <div className="p-8 text-center text-white/40 flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-[#D4AF37]" />
                    <span className="text-xs">Cargando archivos de Google Drive...</span>
                  </div>
                ) : files.length === 0 ? (
                  <div className="p-8 text-center text-white/40">
                    <Folder className="w-8 h-8 mx-auto mb-2 opacity-30 text-[#D4AF37]" />
                    <p className="text-xs">No se encontraron archivos en esta ubicación de Google Drive.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/5">
                    {files.map((file) => {
                      const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                      return (
                        <div
                          key={file.id}
                          className="p-3 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                              {isFolder ? (
                                <Folder className="w-4 h-4 text-[#D4AF37]" />
                              ) : file.mimeType.includes('image') ? (
                                <FileImage className="w-4 h-4 text-emerald-400" />
                              ) : file.mimeType.includes('pdf') ? (
                                <FileText className="w-4 h-4 text-rose-400" />
                              ) : (
                                <File className="w-4 h-4 text-white/60" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              {isFolder ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenDriveFolder(file)}
                                  className="text-xs font-semibold text-white hover:text-[#D4AF37] truncate max-w-xs sm:max-w-md text-left cursor-pointer flex items-center gap-1"
                                >
                                  <span className="truncate">{file.name}</span>
                                  <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
                                </button>
                              ) : (
                                <p className="text-xs font-medium text-white truncate max-w-xs sm:max-w-md">
                                  {file.name}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {(file.webViewLink || file.webContentLink) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCopyDriveLink(file)}
                                  title="Copiar enlace de Google Drive"
                                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer text-[10px] flex items-center gap-1"
                                >
                                  {copiedDriveFileId === file.id ? (
                                    <Check className="w-3.5 h-3.5 text-[#00FF88]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleShareDriveWhatsApp(file)}
                                  title="Enviar enlace por WhatsApp"
                                  className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}

                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 text-[11px] text-[#D4AF37] hover:underline bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 border border-[#D4AF37]/20 px-2.5 py-1 rounded-lg transition"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span className="hidden sm:inline">Abrir en Drive</span>
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteDriveFile(file.id, file.name)}
                              title="Eliminar de Drive"
                              className="p-1.5 text-white/40 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
