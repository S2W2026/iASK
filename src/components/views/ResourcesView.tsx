import { useMemo, useRef, useState } from 'react';
import { Download, Eye, FileText, Pencil, Plus, Search, Trash2, UploadCloud } from 'lucide-react';
import { Course, ResourceAccess, ResourceLevel, StudyResource } from '../../types';
import { MAX_FILE_SIZE } from '../../lib/defaults';
import { accessLabel, fmtDate, fmtSize } from '../../lib/format';
import { dataUrlToBlobUrl, triggerFileDownload } from '../../lib/storage';
import { Modal } from '../ui/Modal';
import { PdfViewerModal } from '../ui/PdfViewerModal';

export interface ResourceSavePayload {
  title: string;
  description: string;
  level: ResourceLevel;
  access: ResourceAccess;
  courseId: string;
  tags: string[];
  fileName?: string;
  size?: number;
  fileData?: string;
}

interface ResourcesViewProps {
  resources: StudyResource[];
  courses: Course[];
  onSave: (
    payload: ResourceSavePayload,
    editing: StudyResource | null,
    onProgress?: (pct: number) => void,
  ) => Promise<void>;
  onDelete: (resource: StudyResource) => void;
  onFetchFileData: (resource: StudyResource) => Promise<string>;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function ResourcesView({
  resources,
  courses,
  onSave,
  onDelete,
  onFetchFileData,
  onToast,
}: ResourcesViewProps) {
  const [search, setSearch] = useState('');
  const [accessFilter, setAccessFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudyResource | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [previewResource, setPreviewResource] = useState<StudyResource | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    level: 'general' as ResourceLevel,
    access: 'public' as ResourceAccess,
    courseId: '',
    tagsInput: '',
    fileName: '',
    size: 0,
    fileData: '',
  });

  const totalStorageUsed = useMemo(
    () => resources.reduce((sum, r) => sum + (r.size || 0), 0),
    [resources],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resources
      .filter((r) => {
        if (q && !r.title.toLowerCase().includes(q) && !(r.description || '').toLowerCase().includes(q)) {
          return false;
        }
        if (accessFilter && r.access !== accessFilter) return false;
        return true;
      })
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  }, [resources, search, accessFilter]);

  const openModal = (r?: StudyResource) => {
    if (r) {
      setEditing(r);
      setForm({
        title: r.title,
        description: r.description || '',
        level: r.level,
        access: r.access,
        courseId: r.courseId || '',
        tagsInput: (r.tags || []).join(', '),
        fileName: r.fileName,
        size: r.size,
        fileData: '',
      });
    } else {
      setEditing(null);
      setForm({
        title: '',
        description: '',
        level: 'general',
        access: 'public',
        courseId: '',
        tagsInput: '',
        fileName: '',
        size: 0,
        fileData: '',
      });
    }
    setUploadProgress(0);
    setModalOpen(true);
  };

  const processFile = (file: File) => {
    if (file.type !== 'application/pdf') {
      onToast('Only PDF files are supported', 'error');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      onToast(`File exceeds maximum size of ${fmtSize(MAX_FILE_SIZE)}`, 'error');
      return;
    }
    setUploadProgress(10);
    const reader = new FileReader();
    reader.onprogress = (e) => {
      if (e.lengthComputable) {
        setUploadProgress(10 + Math.round((e.loaded / e.total) * 60));
      }
    };
    reader.onload = () => {
      const result = String(reader.result || '');
      setForm((prev) => ({
        ...prev,
        fileName: file.name,
        size: file.size,
        fileData: result,
        title: prev.title || file.name.replace(/\.pdf$/i, '').replace(/[-_]/g, ' '),
      }));
      setUploadProgress(100);
      setTimeout(() => setUploadProgress(0), 400);
    };
    reader.onerror = () => {
      onToast('Failed to read PDF file', 'error');
      setUploadProgress(0);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      onToast('Title is required', 'error');
      return;
    }
    if (!editing && !form.fileData) {
      onToast('Please select a PDF file to upload', 'error');
      return;
    }
    if (form.access === 'course' && !form.courseId) {
      onToast('Select a linked course', 'error');
      return;
    }

    const tags = form.tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 15);

    setSaving(true);
    try {
      await onSave(
        {
          title: form.title.trim().slice(0, 160),
          description: form.description.trim().slice(0, 1500),
          level: form.level,
          access: form.access,
          courseId: form.access === 'course' ? form.courseId : '',
          tags,
          fileName: editing ? undefined : form.fileName,
          size: editing ? undefined : form.size,
          fileData: editing ? undefined : form.fileData,
        },
        editing,
        (pct) => setUploadProgress(pct),
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
      setUploadProgress(0);
    }
  };

  const handlePreview = async (r: StudyResource) => {
    setPreviewResource(r);
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewDataUrl(null);
    try {
      const dataUrl = await onFetchFileData(r);
      setPreviewDataUrl(dataUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load PDF preview.';
      setPreviewError(msg);
      onToast('Could not load PDF preview', 'error');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async (r: StudyResource) => {
    try {
      const dataUrl = await onFetchFileData(r);
      const blobUrl = dataUrlToBlobUrl(dataUrl);
      triggerFileDownload(blobUrl, r.fileName || `${r.title}.pdf`);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch {
      onToast('Failed to download PDF', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            PDF Resources
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Upload study guides and past papers stored safely in Firestore chunks (up to 4 MB per
            file).
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Upload PDF
        </button>
      </div>

      <div className="rounded-2xl glass-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
            {[
              { id: '', label: 'All', count: resources.length },
              { id: 'public', label: 'Public', count: resources.filter((r) => r.access === 'public').length },
              { id: 'students', label: 'Students', count: resources.filter((r) => r.access === 'students').length },
              { id: 'paid', label: 'Paid', count: resources.filter((r) => r.access === 'paid').length },
              { id: 'course', label: 'Course', count: resources.filter((r) => r.access === 'course').length },
            ].map((tab) => (
              <button
                key={tab.id || 'all'}
                type="button"
                onClick={() => setAccessFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  accessFilter === tab.id
                    ? 'bg-white dark:bg-[#151B2B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono text-[11px] opacity-70 tabular-nums">{tab.count}</span>
              </button>
            ))}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {fmtSize(totalStorageUsed)} stored · {filtered.length} shown
          </div>
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, description, or filename..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl glass-surface py-16 px-6 text-center">
          <FileText className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
          <p className="text-base font-bold text-slate-900 dark:text-white">No resources uploaded</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload revision guides, notes, or practical guides in PDF format.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="flex flex-col rounded-2xl glass-surface p-5"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-red-600 text-xs font-extrabold text-white">
                  PDF
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {r.title}
                  </h3>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {fmtSize(r.size)} · {fmtDate(r.uploadedAt)}
                  </div>
                </div>
              </div>

              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 line-clamp-2 flex-1">
                {r.description || r.fileName}
              </p>

              <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 truncate">
                {r.level} · {accessLabel(r.access)}
                {r.tags?.length ? ` · ${r.tags.slice(0, 3).join(', ')}` : ''}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  {r.downloadCount || 0} downloads
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handlePreview(r)}
                    title="Preview PDF"
                    aria-label={`Preview ${r.title}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/40 px-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(r)}
                    title="Download PDF"
                    aria-label={`Download ${r.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal(r)}
                    title="Edit metadata"
                    aria-label={`Edit ${r.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(r)}
                    title="Delete resource"
                    aria-label={`Delete ${r.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Resource Metadata' : 'Upload PDF Resource'}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving || (!editing && !form.fileData)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Uploading...' : editing ? 'Update' : 'Upload to Firestore'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {!editing && (
            <div>
              <div
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files[0];
                  if (f) processFile(f);
                }}
                className={`rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
                  dragging
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 hover:border-indigo-400'
                }`}
              >
                <UploadCloud className="h-9 w-9 text-indigo-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {form.fileName || 'Drop a PDF here or click to browse'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {form.fileName ? fmtSize(form.size) : 'PDF only · Maximum 4 MB'}
                </p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) processFile(f);
                }}
              />
              {uploadProgress > 0 && (
                <div className="mt-3">
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Title
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Description
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Level
              </label>
              <select
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value as ResourceLevel })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="general">General</option>
                <option value="UCE">UCE</option>
                <option value="UACE">UACE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Access Level
              </label>
              <select
                value={form.access}
                onChange={(e) => setForm({ ...form, access: e.target.value as ResourceAccess })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="public">Public</option>
                <option value="students">Signed-in Students</option>
                <option value="paid">Paid Students (Unlocked on Approval)</option>
                <option value="course">Course-Specific (Unlocked on Approval)</option>
              </select>
            </div>
            {form.access === 'course' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Linked Course
                </label>
                <select
                  value={form.courseId}
                  onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Select a course...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={form.tagsInput}
                onChange={(e) => setForm({ ...form, tagsInput: e.target.value })}
                placeholder="notes, revision, networking"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Universal Canvas PDF Viewer */}
      <PdfViewerModal
        open={Boolean(previewResource)}
        onClose={() => {
          setPreviewResource(null);
          setPreviewDataUrl(null);
          setPreviewError(null);
        }}
        title={previewResource?.title || 'PDF Preview'}
        fileName={previewResource?.fileName}
        fileSize={previewResource?.size}
        loading={previewLoading}
        dataUrl={previewDataUrl}
        error={previewError}
        onRetry={previewResource ? () => void handlePreview(previewResource) : undefined}
      />
    </div>
  );
}
