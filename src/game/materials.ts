import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

export type MaterialFinish = 'plastic' | 'wood' | 'felt' | 'metal' | 'matte' | 'rubber';

export class MaterialLibrary {
  private cache = new Map<string, THREE.Material>();
  private textures: ProceduralTextures;
  public readonly playerFresnelMaterials: THREE.MeshPhysicalMaterial[] = [];

  constructor(textures: ProceduralTextures) {
    this.textures = textures;
  }

  /**
   * Returns a cached stylized PBR material tuned to its physical surface class.
   */
  get(
    hex: number,
    finish: MaterialFinish = 'plastic',
    emissiveIntensity = 0
  ): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
    const key = `${hex}_${finish}_${emissiveIntensity}`;
    const existing = this.cache.get(key);
    if (existing) return existing as THREE.MeshStandardMaterial;

    let mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;

    switch (finish) {
      case 'plastic':
        mat = new THREE.MeshPhysicalMaterial({
          color: hex,
          roughness: 0.24,
          metalness: 0.03,
          clearcoat: 0.55,
          clearcoatRoughness: 0.16,
          emissive: emissiveIntensity > 0 ? hex : 0x000000,
          emissiveIntensity,
        });
        break;
      case 'wood':
        mat = new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.62,
          metalness: 0.02,
          bumpMap: this.textures.paintedWoodBump,
          bumpScale: 0.02,
          emissive: emissiveIntensity > 0 ? hex : 0x000000,
          emissiveIntensity,
        });
        break;
      case 'felt':
        mat = new THREE.MeshPhysicalMaterial({
          color: hex,
          roughness: 0.92,
          metalness: 0.0,
          sheen: 0.75,
          sheenRoughness: 0.65,
          sheenColor: new THREE.Color(0xfff6eb),
          bumpMap: this.textures.feltBump,
          bumpScale: 0.035,
          map: this.textures.feltMap,
        });
        break;
      case 'metal':
        mat = new THREE.MeshPhysicalMaterial({
          color: hex,
          roughness: 0.22,
          metalness: 0.78,
          clearcoat: 0.4,
          clearcoatRoughness: 0.15,
          emissive: emissiveIntensity > 0 ? hex : 0x000000,
          emissiveIntensity,
        });
        break;
      case 'rubber':
        mat = new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.78,
          metalness: 0.0,
          emissive: emissiveIntensity > 0 ? hex : 0x000000,
          emissiveIntensity,
        });
        break;
      case 'matte':
      default:
        mat = new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.72,
          metalness: 0.02,
          emissive: emissiveIntensity > 0 ? hex : 0x000000,
          emissiveIntensity,
        });
        break;
    }

    this.cache.set(key, mat);
    return mat;
  }

  /**
   * Creates a glossy clearcoat player ball material with a warm Fresnel rim highlight
   * injected cleanly via onBeforeCompile so it stays full PBR + shadow-receiving.
   */
  createPlayerBallMaterial(hex: number, rimHex = 0xfff3c4): THREE.MeshPhysicalMaterial {
    const mat = new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: 0.14,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const rimColor = new THREE.Color(rimHex);
    mat.userData.uFresnelIntensity = { value: 0.55 };

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimColor };
      shader.uniforms.uRimStrength = mat.userData.uFresnelIntensity;
      shader.fragmentShader =
        `uniform vec3 uRimColor;\nuniform float uRimStrength;\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 viewDirF = normalize( vViewPosition );
        float fresnelF = pow( clamp( 1.0 - max( dot( normal, viewDirF ), 0.0 ), 0.0, 1.0 ), 2.6 );
        gl_FragColor.rgb += uRimColor * fresnelF * uRimStrength;
        #include <dithering_fragment>
        `
      );
    };
    mat.customProgramCacheKey = () => `toybox_fresnel_${hex}_${rimHex}`;

    this.playerFresnelMaterials.push(mat);
    this.cache.set(`player_${hex}_${rimHex}`, mat);
    return mat;
  }

  /**
   * Builds a textured glossy PBR material for any of the 6 unlockable ball skins.
   */
  createSkinBallMaterial(skinId: 'classic' | 'soccer' | 'disco' | 'candy' | 'galaxy' | 'lego'): THREE.MeshPhysicalMaterial {
    const key = `skin_${skinId}`;
    const existing = this.cache.get(key);
    if (existing) return existing as THREE.MeshPhysicalMaterial;

    let mat: THREE.MeshPhysicalMaterial;
    if (skinId === 'soccer') {
      mat = new THREE.MeshPhysicalMaterial({ map: this.textures.skinSoccerMap, roughness: 0.32, metalness: 0.04, clearcoat: 0.7 });
    } else if (skinId === 'candy') {
      mat = new THREE.MeshPhysicalMaterial({ map: this.textures.skinCandyMap, roughness: 0.14, metalness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.08 });
    } else if (skinId === 'lego') {
      mat = new THREE.MeshPhysicalMaterial({ map: this.textures.skinLegoMap, bumpMap: this.textures.skinLegoBump, bumpScale: 0.06, roughness: 0.24, metalness: 0.05, clearcoat: 0.85 });
    } else if (skinId === 'disco') {
      mat = new THREE.MeshPhysicalMaterial({ map: this.textures.skinDiscoMap, roughness: 0.1, metalness: 0.92, clearcoat: 1.0, clearcoatRoughness: 0.05 });
    } else if (skinId === 'galaxy') {
      mat = new THREE.MeshPhysicalMaterial({ map: this.textures.skinGalaxyMap, roughness: 0.08, metalness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.06, emissive: new THREE.Color(0x3b1e6d), emissiveIntensity: 0.22 });
    } else {
      mat = new THREE.MeshPhysicalMaterial({ color: 0xff6b6b, roughness: 0.14, metalness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.08 });
    }

    const rimColor = new THREE.Color(skinId === 'galaxy' ? 0xc084fc : 0xfff3c4);
    mat.userData.uFresnelIntensity = { value: 0.55 };
    mat.userData.uFeverColor = { value: new THREE.Color(0xffd129) };
    mat.userData.uFeverStrength = { value: 0.0 };

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimColor };
      shader.uniforms.uRimStrength = mat.userData.uFresnelIntensity;
      shader.uniforms.uFeverColor = mat.userData.uFeverColor;
      shader.uniforms.uFeverStrength = mat.userData.uFeverStrength;
      shader.fragmentShader =
        `uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform vec3 uFeverColor;\nuniform float uFeverStrength;\n` +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 viewDirF = normalize( vViewPosition );
        float fresnelF = pow( clamp( 1.0 - max( dot( normal, viewDirF ), 0.0 ), 0.0, 1.0 ), 2.5 );
        gl_FragColor.rgb += uRimColor * fresnelF * uRimStrength;
        gl_FragColor.rgb += uFeverColor * (0.14 + fresnelF * 0.65) * uFeverStrength;
        #include <dithering_fragment>
        `
      );
    };
    mat.customProgramCacheKey = () => `toybox_skin_${skinId}`;
    this.playerFresnelMaterials.push(mat);
    this.cache.set(key, mat);
    return mat;
  }

  dispose(): void {
    this.cache.forEach((m) => m.dispose());
    this.cache.clear();
  }
}
