"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import type { Instrument } from "@/lib/instruments";

function Icon({ name, size = 20 }: { name: "plus" | "search" | "close" | "edit" | "trash" | "box" | "camera" | "arrow"; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  const paths = {
    plus: <><path d="M12 5v14M5 12h14" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="M3 8v9l9 5 9-5V8M12 13v9" /></>,
    camera: <><path d="M14 5h-4L8 8H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-3l-2-3Z" /><circle cx="12" cy="13" r="3" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
  };

  return <svg {...common}>{paths[name]}</svg>;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

export default function Home() {
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Instrument | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewObjectUrl = useRef<string | null>(null);

  const loadInstruments = useCallback(async (search = "") => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/instruments${search ? `?q=${encodeURIComponent(search)}` : ""}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "No se pudo cargar el inventario.");
      setInstruments(data as Instrument[]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo cargar el inventario.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadInstruments(query.trim()), query ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [loadInstruments, query]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const totalLabel = useMemo(() => String(instruments.length).padStart(2, "0"), [instruments.length]);

  function choosePhoto(file: File | null) {
    if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
    previewObjectUrl.current = file ? URL.createObjectURL(file) : null;
    setSelectedPhoto(file);
    setPhotoPreview(previewObjectUrl.current ?? editing?.photo_url ?? "");
  }

  function openCreate() {
    if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
    previewObjectUrl.current = null;
    setEditing(null);
    setSelectedPhoto(null);
    setPhotoPreview("");
    setError("");
    formRef.current?.reset();
    setModalOpen(true);
  }

  function openEdit(instrument: Instrument) {
    if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
    previewObjectUrl.current = null;
    setEditing(instrument);
    setSelectedPhoto(null);
    setPhotoPreview(instrument.photo_url);
    setError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
    previewObjectUrl.current = null;
    setModalOpen(false);
    setSelectedPhoto(null);
    setPhotoPreview("");
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!formRef.current) return;
    setSaving(true);
    setError("");

    const formData = new FormData(formRef.current);
    if (selectedPhoto) formData.set("photo", selectedPhoto);
    else formData.delete("photo");

    try {
      const response = await fetch(editing ? `/api/instruments/${editing.id}` : "/api/instruments", {
        method: editing ? "PATCH" : "POST",
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "No se pudo guardar el instrumento.");
      if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
      previewObjectUrl.current = null;
      setModalOpen(false);
      setSelectedPhoto(null);
      setPhotoPreview("");
      setNotice(editing ? "Los cambios se guardaron correctamente." : "El instrumento se agregó al inventario.");
      await loadInstruments(query.trim());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo guardar el instrumento.");
    } finally {
      setSaving(false);
    }
  }

  async function removeInstrument(instrument: Instrument) {
    if (!window.confirm(`¿Querés eliminar “${instrument.instrument_name}” del inventario?`)) return;
    setError("");
    try {
      const response = await fetch(`/api/instruments/${instrument.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "No se pudo eliminar el instrumento.");
      setNotice("El instrumento se eliminó del inventario.");
      await loadInstruments(query.trim());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo eliminar el instrumento.");
    }
  }

  return (
    <main className="app-shell">
      <aside className="rail" aria-label="Marca">
        <a className="brand-mark" href="#inicio" aria-label="Instrumentos, inicio"><span>i.</span></a>
        <div className="rail-caption">GESTIÓN<br />DE EQUIPOS</div>
        <div className="rail-bottom"><span className="rail-dot" /> INVENTARIO</div>
      </aside>

      <section className="workspace" id="inicio">
        <header className="topbar">
          <div className="crumb"><span>Panel</span><span className="crumb-slash">/</span><strong>Instrumentos</strong></div>
          <div className="topbar-right"><span className="status-dot" /> Sistema activo <span className="topbar-divider" /> <span className="topbar-date">REGISTRO DIGITAL</span></div>
        </header>

        <div className="content">
          <section className="intro-row">
            <div>
              <p className="eyebrow"><span className="eyebrow-line" /> CONTROL Y TRAZABILIDAD</p>
              <h1>Inventario de <span>instrumentos.</span></h1>
              <p className="intro-copy">Toda la información de tus equipos, organizada en un solo lugar.</p>
            </div>
            <button className="primary-button" onClick={openCreate}><Icon name="plus" size={18} /> Nuevo instrumento</button>
          </section>

          <section className="overview" aria-label="Resumen del inventario">
            <div className="overview-icon"><Icon name="box" size={22} /></div>
            <div className="overview-stat"><span className="stat-label">INSTRUMENTOS REGISTRADOS</span><span className="stat-value">{totalLabel}</span></div>
            <div className="overview-note"><span className="overview-note-dot" /> Inventario actualizado <strong>en tiempo real</strong></div>
            <div className="overview-index">01 <span>/</span> 01</div>
          </section>

          <section className="inventory-section">
            <div className="section-heading">
              <div><p className="eyebrow small-eyebrow">REGISTRO</p><h2>Todos los instrumentos <span className="result-count">{instruments.length}</span></h2></div>
              <label className="search-box"><Icon name="search" size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, parte o serie..." aria-label="Buscar instrumentos" />{query && <button className="search-clear" onClick={() => setQuery("")} aria-label="Limpiar búsqueda"><Icon name="close" size={15} /></button>}</label>
            </div>

            {error && !modalOpen && <div className="banner-error" role="alert">{error}</div>}

            {loading ? (
              <div className="loading-grid" aria-label="Cargando instrumentos">{[1, 2, 3].map((item) => <div className="skeleton-card" key={item}><div className="skeleton-photo" /><div className="skeleton-line" /><div className="skeleton-line short" /></div>)}</div>
            ) : instruments.length > 0 ? (
              <div className="instrument-grid">
                {instruments.map((instrument, index) => (
                  <article className="instrument-card" key={instrument.id} style={{ animationDelay: `${index * 45}ms` }}>
                    <div className="card-photo-wrap">
                      <Image className="card-photo" src={instrument.photo_url} alt={`Foto de ${instrument.instrument_name}`} fill sizes="(max-width: 680px) 100vw, (max-width: 1050px) 50vw, 33vw" unoptimized />
                      <span className="card-number">N.º {String(instruments.length - index).padStart(2, "0")}</span>
                      <div className="card-actions"><button onClick={() => openEdit(instrument)} aria-label={`Editar ${instrument.instrument_name}`}><Icon name="edit" size={16} /></button><button className="delete-action" onClick={() => void removeInstrument(instrument)} aria-label={`Eliminar ${instrument.instrument_name}`}><Icon name="trash" size={16} /></button></div>
                    </div>
                    <div className="card-body">
                      <div className="card-title-row"><div><p className="card-kicker">INSTRUMENTO</p><h3>{instrument.instrument_name}</h3></div><span className="card-arrow"><Icon name="arrow" size={15} /></span></div>
                      <div className="card-details"><div><span>N.º DE PARTE</span><strong>{instrument.part_number}</strong></div><div><span>N.º DE SERIE</span><strong>{instrument.serial_number}</strong></div></div>
                      <div className="card-footer"><div className="person-avatar">{instrument.loaded_by.trim().charAt(0).toUpperCase()}</div><div className="person-meta"><span>CARGADO POR</span><strong>{instrument.loaded_by}</strong></div><time dateTime={instrument.created_at}>{formatDate(instrument.created_at)}</time></div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state"><div className="empty-icon"><Icon name={query ? "search" : "box"} size={27} /></div><p className="eyebrow small-eyebrow">{query ? "SIN COINCIDENCIAS" : "LISTO PARA EMPEZAR"}</p><h3>{query ? "No encontramos resultados." : "Tu inventario comienza acá."}</h3><p>{query ? "Probá con otro nombre, número de parte o serie." : "Agregá el primer instrumento para mantener todos sus datos a mano."}</p>{!query && <button className="primary-button" onClick={openCreate}><Icon name="plus" size={18} /> Agregar instrumento</button>}</div>
            )}
          </section>

          <footer className="page-footer"><span>INVENTARIO DE INSTRUMENTOS</span><span>Datos organizados. Equipos bajo control.</span><span>© {new Date().getFullYear()}</span></footer>
        </div>
      </section>

      {modalOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title">
          <div className="modal-heading"><div><p className="eyebrow small-eyebrow">{editing ? "ACTUALIZAR REGISTRO" : "NUEVO REGISTRO"}</p><h2 id="form-title">{editing ? "Editar instrumento" : "Agregar instrumento"}</h2></div><button className="icon-button" onClick={closeModal} aria-label="Cerrar formulario"><Icon name="close" /></button></div>
          <form ref={formRef} onSubmit={handleSubmit}>
            <div className="form-grid">
              <label className="field full-field"><span>Nombre de quien carga <b>*</b></span><input name="loaded_by" defaultValue={editing?.loaded_by ?? ""} placeholder="Ej. María González" required maxLength={120} /></label>
              <label className="field full-field"><span>Nombre del instrumento <b>*</b></span><input name="instrument_name" defaultValue={editing?.instrument_name ?? ""} placeholder="Ej. Multímetro digital" required maxLength={160} /></label>
              <label className="field"><span>Número de parte <b>*</b></span><input name="part_number" defaultValue={editing?.part_number ?? ""} placeholder="Ej. MT-2040" required maxLength={100} /></label>
              <label className="field"><span>Número de serie <b>*</b></span><input name="serial_number" defaultValue={editing?.serial_number ?? ""} placeholder="Ej. SN-009812" required maxLength={100} /></label>
              <div className="field full-field"><span>Foto del instrumento {!editing && <b>*</b>}</span><label className={`upload-zone ${photoPreview ? "has-photo" : ""}`}>
                {photoPreview ? <><Image src={photoPreview} alt="Vista previa del instrumento" fill sizes="(max-width: 570px) 100vw, 514px" unoptimized /><span className="replace-photo"><Icon name="camera" size={17} /> Cambiar foto</span></> : <><span className="upload-icon"><Icon name="camera" size={21} /></span><span className="upload-title">Elegí una foto o arrastrala acá</span><span className="upload-subtitle">JPG, PNG o WebP · Máximo 5 MB</span></>}
                <input ref={fileInputRef} name="photo" type="file" accept="image/jpeg,image/png,image/webp" required={!editing} onChange={(event) => choosePhoto(event.target.files?.[0] ?? null)} />
              </label></div>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="modal-actions"><span className="required-note"><b>*</b> Campos obligatorios</span><div><button className="secondary-button" type="button" onClick={closeModal} disabled={saving}>Cancelar</button><button className="primary-button" type="submit" disabled={saving}>{saving ? <><span className="spinner" /> Guardando...</> : editing ? "Guardar cambios" : "Agregar instrumento"}</button></div></div>
          </form>
        </section>
      </div>}

      {notice && <div className="toast" role="status"><span className="toast-check">✓</span>{notice}</div>}
    </main>
  );
}