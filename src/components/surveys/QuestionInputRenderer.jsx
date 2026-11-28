import React, { useEffect, useRef } from 'react';

/**
 * Renderizador universal para los 16 tipos de preguntas + opción "Otro" personalizada
 * Se utiliza tanto en:
 * 1) La Vista del Encuestado (Desktop & Mobile)
 * 2) La Previsualización en vivo del Editor
 * 3) El Visor/Editor individual de respuestas del Administrador
 */
export default function QuestionInputRenderer({
  question,
  questionNumber,
  showNumber = true,
  answerEntry = { value: '', otherText: '', fileMetadata: null },
  onChange,
  disabled = false,
  validationError = null,
  accentColor = '#7c6cff'
}) {
  const textareaRef = useRef(null);
  const cfg = question?.optionsConfig || {};
  const val = answerEntry?.value;
  const otherText = answerEntry?.otherText || '';

  // Auto-expansión vertical de áreas de texto ("se agrandan solos si necesita más espacio")
  useEffect(() => {
    const el = textareaRef.current;
    if (!el || question?.questionType !== 'long_text') return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, (cfg.rows || 3) * 26 + 24)}px`;
  }, [val, question?.questionType, cfg.rows]);

  if (!question) return null;

  const handleValueChange = (newValue, newOtherText = otherText, fileMetadata = answerEntry?.fileMetadata) => {
    if (disabled || !onChange) return;
    onChange({
      value: newValue,
      otherText: newOtherText,
      fileMetadata
    });
  };

  // 16. Bloque informativo / instrucciones / imagen
  if (question.questionType === 'info_block') {
    return (
      <div className={`srv-info-block style-${cfg.calloutStyle || 'info'}`}>
        <div className="srv-info-header">
          <span className="srv-info-icon">ℹ️</span>
          <div>
            <h3 className="srv-question-title">{question.title}</h3>
            {question.description && <p className="srv-question-desc">{question.description}</p>}
          </div>
        </div>
        {question.instructions && <div className="srv-question-instructions">{question.instructions}</div>}
        {(question.imageUrl || cfg.bannerImageUrl) && (
          <div className="srv-question-image-wrap">
            <img src={question.imageUrl || cfg.bannerImageUrl} alt={question.title} className="srv-question-image" />
          </div>
        )}
      </div>
    );
  }

  const renderControl = () => {
    switch (question.questionType) {
      // 1. Texto corto
      case 'short_text':
        return (
          <div className="srv-input-wrap">
            <input
              type="text"
              className={`srv-input ${cfg.celesteBox ? 'srv-celeste-box' : ''}`}
              placeholder={cfg.placeholder || 'Escribe tu respuesta...'}
              value={val || ''}
              maxLength={cfg.maxLength || 250}
              disabled={disabled}
              onChange={(e) => handleValueChange(e.target.value)}
            />
            {cfg.maxLength && (
              <span className="srv-char-counter">
                {(val || '').length} / {cfg.maxLength}
              </span>
            )}
          </div>
        );

      // 2. Texto largo
      case 'long_text':
        return (
          <div className="srv-input-wrap">
            <textarea
              ref={textareaRef}
              className={`srv-textarea srv-autoexpand-textarea ${cfg.celesteBox ? 'srv-celeste-box' : ''}`}
              rows={cfg.rows || 4}
              placeholder={cfg.placeholder || 'Desarrolla tu respuesta aquí...'}
              value={val || ''}
              maxLength={cfg.maxLength || 25000}
              disabled={disabled}
              onChange={(e) => handleValueChange(e.target.value)}
            />
            {cfg.maxLength && (
              <span className="srv-char-counter">
                {(val || '').length} / {cfg.maxLength}
              </span>
            )}
          </div>
        );

      // 3. Selección única (Radio + opción Otro)
      case 'single_choice': {
        const options = Array.isArray(cfg.options) ? cfg.options : [];
        return (
          <div className={`srv-choice-list ${cfg.layout === 'grid' ? 'grid-layout' : ''}`}>
            {options.map((opt, idx) => {
              const selected = val === opt;
              return (
                <label
                  key={`${opt}_${idx}`}
                  className={`srv-choice-item ${selected ? 'selected' : ''} ${disabled ? 'disabled' : ''}`}
                >
                  <input
                    type="radio"
                    name={`q_${question.id}`}
                    checked={selected}
                    disabled={disabled}
                    onChange={() => handleValueChange(opt)}
                  />
                  <span className="srv-radio-dot" />
                  <span className="srv-choice-text">{opt}</span>
                </label>
              );
            })}

            {question.allowOther && (
              <div className="srv-other-container">
                <label className={`srv-choice-item ${val === '__OTHER__' ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name={`q_${question.id}`}
                    checked={val === '__OTHER__'}
                    disabled={disabled}
                    onChange={() => handleValueChange('__OTHER__', otherText)}
                  />
                  <span className="srv-radio-dot" />
                  <span className="srv-choice-text">{question.otherLabel || 'Otro (especificar)'}</span>
                </label>
                {val === '__OTHER__' && (
                  <input
                    type="text"
                    className="srv-input srv-other-input"
                    placeholder={question.otherPlaceholder || 'Escribe tu respuesta personalizada...'}
                    value={otherText}
                    disabled={disabled}
                    autoFocus
                    onChange={(e) => handleValueChange('__OTHER__', e.target.value)}
                  />
                )}
              </div>
            )}

            {!question.isRequired && val && !disabled && (
              <div>
                <button
                  type="button"
                  className="srv-clear-choice-btn"
                  onClick={() => handleValueChange('', '')}
                >
                  ✕ Dejar en blanco
                </button>
              </div>
            )}
          </div>
        );
      }

      // 4. Selección múltiple (Pills/Cards) y 13. Casillas de verificación (Checkboxes)
      case 'multiple_choice':
      case 'checkboxes': {
        const options = Array.isArray(cfg.options) ? cfg.options : [];
        const selectedArr = Array.isArray(val) ? val : [];
        const exclusiveOpt = cfg.exclusiveOption || null;
        const toggleOption = (optVal) => {
          const exists = selectedArr.includes(optVal);
          let next;
          if (exists) {
            next = selectedArr.filter((x) => x !== optVal);
          } else if (exclusiveOpt && optVal === exclusiveOpt) {
            next = [exclusiveOpt];
          } else if (exclusiveOpt) {
            next = [...selectedArr.filter((x) => x !== exclusiveOpt), optVal];
          } else {
            next = [...selectedArr, optVal];
          }
          handleValueChange(next, otherText);
        };
        const isOtherChecked = selectedArr.includes('__OTHER__');

        return (
          <div className="srv-choice-list">
            {(cfg.minSelections > 0 || cfg.maxSelections > 0) && (
              <div className="srv-selection-hint">
                {cfg.minSelections > 0 && `Mínimo ${cfg.minSelections}`}
                {cfg.minSelections > 0 && cfg.maxSelections > 0 && ' · '}
                {cfg.maxSelections > 0 && `Máximo ${cfg.maxSelections} opciones`}
              </div>
            )}
            {options.map((opt, idx) => {
              const checked = selectedArr.includes(opt);
              return (
                <label
                  key={`${opt}_${idx}`}
                  className={`srv-choice-item ${checked ? 'selected' : ''} ${disabled ? 'disabled' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => toggleOption(opt)}
                  />
                  <span className="srv-checkbox-box">{checked ? '✓' : ''}</span>
                  <span className="srv-choice-text">{opt}</span>
                </label>
              );
            })}

            {question.allowOther && (
              <div className="srv-other-container">
                <label className={`srv-choice-item ${isOtherChecked ? 'selected' : ''}`}>
                  <input
                    type="checkbox"
                    checked={isOtherChecked}
                    disabled={disabled}
                    onChange={() => toggleOption('__OTHER__')}
                  />
                  <span className="srv-checkbox-box">{isOtherChecked ? '✓' : ''}</span>
                  <span className="srv-choice-text">{question.otherLabel || 'Otro (especificar)'}</span>
                </label>
                {isOtherChecked && (
                  <input
                    type="text"
                    className="srv-input srv-other-input"
                    placeholder={question.otherPlaceholder || 'Especifica tu respuesta...'}
                    value={otherText}
                    disabled={disabled}
                    onChange={(e) => handleValueChange(selectedArr, e.target.value)}
                  />
                )}
              </div>
            )}
          </div>
        );
      }

      // 5. Lista desplegable (Dropdown + opción Otro)
      case 'dropdown': {
        const options = Array.isArray(cfg.options) ? cfg.options : [];
        return (
          <div className="srv-input-wrap">
            <select
              className="srv-select"
              value={val || ''}
              disabled={disabled}
              onChange={(e) => handleValueChange(e.target.value, otherText)}
            >
              <option value="">{cfg.placeholder || 'Selecciona una opción...'}</option>
              {options.map((opt, idx) => (
                <option key={`${opt}_${idx}`} value={opt}>
                  {opt}
                </option>
              ))}
              {question.allowOther && (
                <option value="__OTHER__">{question.otherLabel || 'Otro (especificar)...'}</option>
              )}
            </select>
            {question.allowOther && val === '__OTHER__' && (
              <input
                type="text"
                className="srv-input srv-other-input"
                placeholder={question.otherPlaceholder || 'Escribe tu respuesta personalizada...'}
                value={otherText}
                disabled={disabled}
                onChange={(e) => handleValueChange('__OTHER__', e.target.value)}
              />
            )}
          </div>
        );
      }

      // 6. Sí o No
      case 'yes_no': {
        const yesLabel = cfg.yesLabel || 'Sí';
        const noLabel = cfg.noLabel || 'No';
        return (
          <div className="srv-yesno-wrap">
            <div className="srv-yesno-grid">
              <button
                type="button"
                disabled={disabled}
                className={`srv-yesno-btn yes ${val === yesLabel ? 'selected' : ''}`}
                onClick={() =>
                  handleValueChange(!question.isRequired && val === yesLabel ? '' : yesLabel)
                }
              >
                <span className="srv-yesno-icon">✓</span>
                <span>{yesLabel}</span>
              </button>
              <button
                type="button"
                disabled={disabled}
                className={`srv-yesno-btn no ${val === noLabel ? 'selected' : ''}`}
                onClick={() =>
                  handleValueChange(!question.isRequired && val === noLabel ? '' : noLabel)
                }
              >
                <span className="srv-yesno-icon">✕</span>
                <span>{noLabel}</span>
              </button>
            </div>
            {question.allowOther && (
              <div className="srv-other-container" style={{ marginTop: '0.65rem' }}>
                <button
                  type="button"
                  disabled={disabled}
                  className={`srv-btn-chip ${val === '__OTHER__' ? 'active' : ''}`}
                  onClick={() => handleValueChange('__OTHER__', otherText)}
                >
                  {question.otherLabel || 'Otro / Depende'}
                </button>
                {val === '__OTHER__' && (
                  <input
                    type="text"
                    className="srv-input srv-other-input"
                    placeholder={question.otherPlaceholder || 'Especifica tu respuesta...'}
                    value={otherText}
                    disabled={disabled}
                    onChange={(e) => handleValueChange('__OTHER__', e.target.value)}
                  />
                )}
              </div>
            )}
          </div>
        );
      }

      // 7. Fecha y hora
      case 'datetime':
        return (
          <div className="srv-input-wrap">
            <input
              type={cfg.mode || 'datetime-local'}
              className={`srv-input ${cfg.celesteBox ? 'srv-celeste-box' : ''}`}
              value={val || ''}
              min={cfg.minDate || undefined}
              max={cfg.maxDate || undefined}
              disabled={disabled}
              onChange={(e) => handleValueChange(e.target.value)}
            />
          </div>
        );

      // 8. Respuesta numérica
      case 'number':
        return (
          <div className="srv-number-wrap">
            <input
              type="number"
              className="srv-input"
              placeholder={cfg.placeholder || '0'}
              value={val ?? ''}
              min={cfg.min ?? undefined}
              max={cfg.max ?? undefined}
              step={cfg.step || 1}
              disabled={disabled}
              onChange={(e) => handleValueChange(e.target.value === '' ? '' : Number(e.target.value))}
            />
            {cfg.unit && <span className="srv-number-unit">{cfg.unit}</span>}
          </div>
        );

      // 9. Correo electrónico
      case 'email':
        return (
          <div className="srv-input-wrap">
            <input
              type="email"
              className="srv-input"
              placeholder={cfg.placeholder || 'correo@ejemplo.cl'}
              value={val || ''}
              disabled={disabled}
              onChange={(e) => handleValueChange(e.target.value)}
            />
          </div>
        );

      // 10. Número telefónico
      case 'phone':
        return (
          <div className="srv-input-wrap">
            <input
              type="tel"
              className="srv-input"
              placeholder={cfg.placeholder || '+56 9 1234 5678'}
              value={val || ''}
              disabled={disabled}
              onChange={(e) => handleValueChange(e.target.value)}
            />
          </div>
        );

      // 11. Escala de valoración lineal (1-5, 1-10)
      case 'linear_scale': {
        const min = Number(cfg.min ?? 1);
        const max = Number(cfg.max ?? 5);
        const steps = [];
        for (let i = min; i <= max; i++) steps.push(i);

        return (
          <div className="srv-scale-wrap">
            <div className="srv-scale-buttons">
              {steps.map((num) => {
                const active = Number(val) === num;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={disabled}
                    className={`srv-scale-btn ${active ? 'selected' : ''}`}
                    style={active ? { backgroundColor: accentColor, borderColor: accentColor } : undefined}
                    onClick={() => handleValueChange(num)}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
            <div className="srv-scale-labels">
              <span>{cfg.minLabel || `${min} (Mínimo)`}</span>
              <span>{cfg.maxLabel || `${max} (Máximo)`}</span>
            </div>
          </div>
        );
      }

      // 12. Calificación mediante estrellas
      case 'star_rating': {
        const maxStars = Number(cfg.maxStars || 5);
        const currentRating = Number(val) || 0;
        const stars = Array.from({ length: maxStars }, (_, i) => i + 1);

        return (
          <div className="srv-stars-wrap">
            <div className="srv-stars-row" role="radiogroup" aria-label={question.title}>
              {stars.map((starNum) => {
                const filled = starNum <= currentRating;
                return (
                  <button
                    key={starNum}
                    type="button"
                    disabled={disabled}
                    className={`srv-star-btn ${filled ? 'filled' : ''}`}
                    onClick={() => handleValueChange(starNum)}
                    title={`${starNum} de ${maxStars} estrellas`}
                  >
                    ★
                  </button>
                );
              })}
              {currentRating > 0 && (
                <span className="srv-star-badge">
                  {currentRating} / {maxStars}
                </span>
              )}
            </div>
            {(cfg.lowLabel || cfg.highLabel) && (
              <div className="srv-scale-labels">
                <span>{cfg.lowLabel}</span>
                <span>{cfg.highLabel}</span>
              </div>
            )}
          </div>
        );
      }

      // 14. Carga de archivos e imágenes (con validación MIME, tamaño y vista previa)
      case 'file_upload': {
        const maxMB = Number(cfg.maxSizeMB || 4);
        const currentMeta = answerEntry?.fileMetadata || (typeof val === 'object' ? val : null);

        const handleFileSelect = (e) => {
          const file = e.target.files?.[0];
          if (!file) return;

          if (file.size > maxMB * 1024 * 1024) {
            alert(`El archivo supera el tamaño máximo permitido de ${maxMB} MB.`);
            return;
          }

          const reader = new FileReader();
          reader.onload = () => {
            const isImg = file.type.startsWith('image/');
            const meta = {
              name: file.name,
              size: file.size,
              type: file.type,
              uploadedAt: new Date().toISOString(),
              previewDataUrl: isImg && file.size < 1.5 * 1024 * 1024 ? reader.result : null
            };
            handleValueChange(file.name, '', meta);
          };
          reader.readAsDataURL(file);
        };

        return (
          <div className="srv-file-upload">
            <label className={`srv-file-dropzone ${disabled ? 'disabled' : ''}`}>
              <input
                type="file"
                disabled={disabled}
                accept={(cfg.allowedTypes || []).join(',')}
                onChange={handleFileSelect}
                hidden
              />
              <div className="srv-file-icon">📎</div>
              <div className="srv-file-title">
                {currentMeta?.name ? 'Cambiar archivo adjunto' : 'Haz clic para seleccionar un archivo o imagen'}
              </div>
              <div className="srv-file-hint">
                Formatos: {cfg.allowedExtensionsLabel || 'PNG, JPG, PDF'} · Máx. {maxMB} MB
              </div>
            </label>

            {currentMeta?.name && (
              <div className="srv-file-preview-card">
                {currentMeta.previewDataUrl && (
                  <img src={currentMeta.previewDataUrl} alt={currentMeta.name} className="srv-file-thumb" />
                )}
                <div className="srv-file-info">
                  <div className="srv-file-name">{currentMeta.name}</div>
                  <div className="srv-file-size">
                    {Math.max(1, Math.round((currentMeta.size || 1024) / 1024))} KB · Adjuntado correctamente
                  </div>
                </div>
                {!disabled && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleValueChange('', '', null)}
                  >
                    ✕ Quitar
                  </button>
                )}
              </div>
            )}
          </div>
        );
      }

      // 15. Matrices de preguntas (Responsive en Escritorio y Tarjetas por Fila en Celular)
      case 'matrix_grid': {
        const rows = Array.isArray(cfg.rows) ? cfg.rows : [];
        const columns = Array.isArray(cfg.columns) ? cfg.columns : [];
        const matrixVal = val && typeof val === 'object' && !Array.isArray(val) ? val : {};
        const isMulti = cfg.matrixMode === 'multiple';

        const handleCellToggle = (rowLabel, colLabel) => {
          if (disabled) return;
          const nextMatrix = { ...matrixVal };
          if (isMulti) {
            const currentRowArr = Array.isArray(nextMatrix[rowLabel]) ? nextMatrix[rowLabel] : [];
            nextMatrix[rowLabel] = currentRowArr.includes(colLabel)
              ? currentRowArr.filter((c) => c !== colLabel)
              : [...currentRowArr, colLabel];
          } else {
            nextMatrix[rowLabel] = colLabel;
          }
          handleValueChange(nextMatrix);
        };

        return (
          <div className="srv-matrix-wrapper">
            <table className="srv-matrix-table">
              <thead>
                <tr>
                  <th className="srv-matrix-corner">Criterio / Aspecto</th>
                  {columns.map((col, cIdx) => (
                    <th key={`${col}_${cIdx}`} className="srv-matrix-col-head">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rIdx) => {
                  const rowSelection = matrixVal[row];
                  return (
                    <tr key={`${row}_${rIdx}`}>
                      <td className="srv-matrix-row-label">{row}</td>
                      {columns.map((col, cIdx) => {
                        const checked = isMulti
                          ? Array.isArray(rowSelection) && rowSelection.includes(col)
                          : rowSelection === col;
                        return (
                          <td
                            key={`${col}_${cIdx}`}
                            className={`srv-matrix-cell ${checked ? 'selected' : ''}`}
                            data-col-label={col}
                            onClick={() => handleCellToggle(row, col)}
                          >
                            <span className={`srv-matrix-indicator ${isMulti ? 'box' : 'dot'} ${checked ? 'checked' : ''}`}>
                              {checked ? (isMulti ? '✓' : '●') : ''}
                            </span>
                            <span className="srv-matrix-mobile-col-name">{col}</span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      }

      default:
        return (
          <input
            type="text"
            className="srv-input"
            value={val || ''}
            disabled={disabled}
            onChange={(e) => handleValueChange(e.target.value)}
          />
        );
    }
  };

  return (
    <div className={`srv-question-card ${validationError ? 'has-error' : ''}`}>
      <div className="srv-question-header">
        <div className="srv-question-title-row">
          {showNumber && questionNumber !== undefined && (
            <span className="srv-question-num" style={{ borderColor: accentColor, color: accentColor }}>
              {questionNumber}
            </span>
          )}
          <h3 className="srv-question-title">
            {question.title}
            {question.isRequired && (
              <span className="srv-required-star" title="Pregunta obligatoria">
                *
              </span>
            )}
          </h3>
        </div>
        {question.description && <p className="srv-question-desc">{question.description}</p>}
        {question.instructions && <div className="srv-question-instructions">💡 {question.instructions}</div>}
      </div>

      {question.imageUrl && (
        <div className="srv-question-image-wrap">
          <img src={question.imageUrl} alt={question.title} className="srv-question-image" />
        </div>
      )}

      <div className="srv-question-body">{renderControl()}</div>

      {validationError && (
        <div className="srv-validation-error" role="alert">
          <span>⚠️</span> {validationError}
        </div>
      )}
    </div>
  );
}
