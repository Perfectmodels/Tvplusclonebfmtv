'use client';

import { useId, useState } from 'react';
import SproutVideoLibrary from './SproutVideoLibrary';
import type { SproutVideo, SproutVideoKind } from '../../lib/video/sproutvideo-types';
import styles from './SproutVideoPicker.module.css';

export default function SproutVideoPicker({ kind, onSelect, disabled }: {
  kind: SproutVideoKind;
  onSelect: (video: SproutVideo) => void;
  disabled?: boolean;
}) {
  const panel = useId();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [uploadRequest,setUploadRequest]=useState(0);

  return (
    <div className={styles.picker}>
      <button
        type="button"
        className="admin-btn admin-btn-ghost"
        aria-expanded={open}
        aria-controls={panel}
        disabled={disabled && !open}
        onClick={() => {
          setOpen(current => {
            const next = !current;
            if (next) setMounted(true);
            return next;
          });
        }}
      >
        {open ? 'Fermer la vidéothèque' : 'Choisir ou téléverser une vidéo'}
      </button>
      {kind==='replay'&&<button type="button" className="admin-btn admin-btn-primary" disabled={disabled} onClick={()=>{setMounted(true);setOpen(true);setUploadRequest(v=>v+1);}}>Téléverser directement sur SproutVideo</button>}
      {mounted && (
        <div id={panel} hidden={!open} className={styles.panel}>
          <SproutVideoLibrary
            kind={kind}
            compact
            uploadRequest={uploadRequest}
            disabled={disabled}
            onSelect={video => {
              onSelect(video);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
