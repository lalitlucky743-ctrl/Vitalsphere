import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';

export interface WebGLCapabilities {
  supported: boolean;
  isSoftwareGl: boolean;
  prefersReducedMotion: boolean;
}

let cachedSupport: { supported: boolean; isSoftwareGl: boolean } | null = null;

export function detectWebGLSupport(): { supported: boolean; isSoftwareGl: boolean } {
  if (cachedSupport) return cachedSupport;
  if (typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: false };
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);

    if (!gl) {
      cachedSupport = { supported: false, isSoftwareGl: false };
      return cachedSupport;
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);

    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSupport = { supported: true, isSoftwareGl };
    return cachedSupport;
  } catch {
    cachedSupport = { supported: false, isSoftwareGl: false };
    return cachedSupport;
  }
}

export function useWebGLSupport(): WebGLCapabilities {
  const motionReduced = useReducedMotion();
  const [caps, setCaps] = useState<{ supported: boolean; isSoftwareGl: boolean }>(() =>
    detectWebGLSupport()
  );

  useEffect(() => {
    setCaps(detectWebGLSupport());
  }, []);

  return {
    supported: caps.supported,
    isSoftwareGl: caps.isSoftwareGl,
    prefersReducedMotion: Boolean(motionReduced),
  };
}
