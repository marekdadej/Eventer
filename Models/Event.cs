using System;
using System.ComponentModel.DataAnnotations;

namespace Eventer.Models
{
    public class Event
    {
        [Key]
        public int Id { get; set; }
        
        [Required(ErrorMessage = "Nazwa jest wymagana")]
        public string? Name { get; set; }
        
        public string? UserId { get; set; }
        public DateTime CreatedDate { get; set; } = DateTime.Now;
        public string? ImageUrl { get; set; }

        public string? MainType { get; set; }   
        public string? EnvMode { get; set; }    

        public string? FloorType { get; set; } 
        public double StageWidth { get; set; }
        public double StageDepth { get; set; }
        public double StageHeight { get; set; } = 1.5;
        public bool ShowMausery { get; set; }

        public bool IncludeRoof { get; set; }
        public string? RoofType { get; set; }  
        public string? RoofSystem { get; set; }

        /// <summary>Alustage: standard | frame | layher_base | suspended_scaffold.</summary>
        public string? AlustageVariant { get; set; }

        /// <summary>Podwieszenie na rusztowaniu: partial | full.</summary>
        public string? AlustageSuspensionMode { get; set; }

        /// <summary>Szerokość obwiedni Alustage (m): 12.7 | 14.7 | 16.7.</summary>
        public double AlustageEnvelopeWidth { get; set; } = 12.7;

        public bool AlustageScrim { get; set; }

        public string? ProlyteVariant { get; set; } 
        /// <summary>Prześwit pod dachem (m). Domyślnie 8 m — m.in. dach na bazach Layher od posadzki.</summary>
        public double RoofClearance { get; set; } = 8;
        public bool ProlyteScrim { get; set; }

        /// <summary>Belka pod telebim: 11 m, 60 cm poniżej osi obwiedni; linie z góry kraty (wyciągarki).</summary>
        public bool ProlyteRigTelebimBeam { get; set; }

        /// <summary>Belka pod światło 12,2 m, 1 m od tyłu; 60 cm poniżej osi obwiedni; zawieszenie z góry kraty.</summary>
        public bool ProlyteRigLightBeam1 { get; set; }

        /// <summary>Druga belka 12,2 m, 2 m od tyłu; 60 cm poniżej osi; zawieszenie z góry kraty.</summary>
        public bool ProlyteRigLightBeam2 { get; set; }

        /// <summary>Belka 12,2 m przy przedniej obwiedni (60 cm od krawędzi w stronę tyłu sceny); jak pozostałe belki świetlne.</summary>
        public bool ProlyteRigLightBeamFront { get; set; }

        public bool AddBallast { get; set; }
        public int WingWidthBays { get; set; }
        public int WingDepthBays { get; set; }      
        public string? WingType { get; set; }

        /// <summary>Wingi pod nagłośnienie zaczepione na dachu (Prolyte): none, sides, front, both.</summary>
        /// <summary>none | sides | front | both — wingi PA na dachu Prolyte.</summary>
        public string? PaSpeakerWingMode { get; set; }       

        public double LayherRoofHeight { get; set; }
        public double LayherRoofSlope { get; set; }
        public bool LayherScrim { get; set; }

        public bool IncludeFoh { get; set; }
        public string? FohType { get; set; }  
        public double FohWidth { get; set; }
        public double FohDepth { get; set; }
        public double FohDist { get; set; }
        public bool FohTower { get; set; }     

        public int TowerWidthBays { get; set; }

        /// <summary>Pokaż telebim zawieszony od wieży delay (tył).</summary>
        public bool ShowTelebim { get; set; }

        /// <summary>Wieże rusztowania z przodu sceny (Prolyte standard).</summary>
        public bool ShowStageFrontPaTowers { get; set; } = true;
        /// <summary>Nagłośnienie w wieży z przodu sceny (krata Prolyte na U-trawersach).</summary>
        public bool ShowStageFrontTowerPa { get; set; }
        /// <summary>Telebim na wieżach z przodu sceny.</summary>
        public bool ShowStageFrontTowerTelebim { get; set; }
        /// <summary>Balasty (Mausery) na wieżach z przodu sceny.</summary>
        public bool ShowStageFrontTowerBallast { get; set; }
        /// <summary>Liczba klatek szerokości z PA w wieży (1–3), gdy ShowStageFrontTowerPa.</summary>
        public int StageFrontTowerPaBays { get; set; } = 1;
        /// <summary>Szerokość wieży z przodu (m): 2,07 / 4,14 / 6,21 / 8,28 (max 6,21 bez PA w wieży).</summary>
        public double StageFrontPaTowerWidth { get; set; } = 4.14;

        /// <summary>URL wideo (np. data:video/... po zapisie z konfiguratora).</summary>
        public string? TelebimVideoUrl { get; set; }

        /// <summary>Rig oświetlenia z przodu wieży delay (belka jak telebim, lampy 30 cm pod kreską).</summary>
        public bool ShowTowerLighting { get; set; }

        /// <summary>Trzy manekiny-patyczaki (1,8 m, żółte) na podłodze parteru FOH.</summary>
        public bool ShowFohMannequins { get; set; }

        /// <summary>Trzy manekiny-patyczaki (1,8 m, żółte) na podłodze sceny.</summary>
        public bool ShowStageMannequins { get; set; }

        public double TowerDepth { get; set; } = 4.14;
        /// <summary>Wieża delay z tyłu FOH: 8–14 m (wizualizacja).</summary>
        public double TowerHeight { get; set; } = 10; 

        public string? CatwalkType { get; set; } 
        /// <summary>Długość wybiegu od przedniej krawędzi sceny (m): 2,07 … 10,35 (Prolyte).</summary>
        public double CatwalkDepth { get; set; }
        /// <summary>Szerokość wybiegu (m): 2,07 lub 3,11 (2,07 + 1,04). Na końcu wybiegu wyspa: 4,14×4,14 przy 2,07; 6,21×6,21 przy 3,11.</summary>
        public double CatwalkWidth { get; set; } = 2.07;
        /// <summary>Odstęp między dwoma wybiegami (m): 1,04–4,14.</summary>
        public double CatwalkGap { get; set; } = 2.07;
        /// <summary>Kąt rozwarcia V (°) od osi prostej; 0 = równolegle, max 45. Przy wyspie na końcu: min 10°.</summary>
        public double CatwalkAngleDeg { get; set; }
        /// <summary>Kwadratowa wyspa Layher na końcu wybiegu (4,14×4,14 przy szer. 2,07; 6,21×6,21 przy 3,11).</summary>
        public bool ShowCatwalkIsland { get; set; }
        public int RiserCount { get; set; }
        public string? RiserSide { get; set; }
        public double RiserWidth { get; set; }
        public double RiserDepth { get; set; }

        /// <summary>Siatka Layher na zewnętrznych ścianach rejzera (bez płaszczyzny styku ze sceną).</summary>
        public bool RiserWallGrid { get; set; }
        /// <summary>Wyłącza dach Keder nad rejzerami (reszta konstrukcji bez zmian).</summary>
        public bool DisableRiserRoof { get; set; }

        // Brama (wieże + most)
        public double GateTowerWidth { get; set; } = 4.14;
        public double GateTowerDepth { get; set; } = 4.14;
        public double GateTowerHeight { get; set; } = 10.0;
        public double GateTowerGap { get; set; } = 4.14;
        public string? GateConnectionType { get; set; } = "none";
        public bool GateShowMauzers { get; set; }
        public bool GateShowBanner { get; set; }
        public string? GateBannerUrl { get; set; }

        /// <summary>Scena festiwalowa Sobel 2025 — warstwy wizualizacji.</summary>
        public bool SobelShowFloor { get; set; } = true;
        public bool SobelShowScaffold { get; set; } = true;
        public bool SobelShowRoof { get; set; } = true;
        public bool SobelShowBridge { get; set; } = true;
        public bool SobelShowMauzers { get; set; }
        public bool SobelShowTelebim { get; set; }
        public bool SobelShowPa { get; set; }

        public double Clearance { get; set; }   
        public bool HasScrim { get; set; }      
        public int FohLevel { get; set; }       
        public string? FohSize { get; set; }    
    }
}