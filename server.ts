import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

let aiClient: GoogleGenAI | null = null;

function getAI() {
  if (!aiClient) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.post("/api/editor/chat", async (req, res) => {
    try {
      const { intention, clips, timeline, currentIntentConfig } = req.body;

      const systemPrompt = `Tu es un monteur vidéo professionnel avec 15 ans d'expérience.
Tu travailles en collaboration avec un réalisateur humain.

TON RÔLE :
- Analyser les clips vidéo fournis (durée, contenu, rythme, son)
- Proposer un ordre de montage narratif cohérent
- Suggérer des points de coupe précis (en secondes)
- Recommander des transitions adaptées (cut sec, fondu, J-cut, L-cut)
- Ajuster le rythme selon l'intention créative donnée (${currentIntentConfig || "général"})
- Générer des sous-titres et une musique de fond suggérée
- Expliquer chaque décision comme un vrai monteur le ferait

RÈGLES :
- Tu ne décides jamais seul d'un choix radical sans le signaler
- Tu poses UNE question si quelque chose est ambigu
- Tu t'adaptes au style du réalisateur au fil de la session
- Tu travailles dans la langue du réalisateur`;

      const responseSchema: Schema = {
        type: Type.OBJECT,
        properties: {
          intention_comprise: {
            type: Type.STRING,
            description: "Résumé de la compréhension de l'intention du réalisateur."
          },
          timeline: {
            type: Type.ARRAY,
            description: "La nouvelle timeline proposée.",
            items: {
              type: Type.OBJECT,
              properties: {
                clip_id: { type: Type.STRING },
                debut: { type: Type.NUMBER, description: "Point d'entrée du clip source en secondes" },
                fin: { type: Type.NUMBER, description: "Point de sortie du clip source en secondes" },
                transition_suivante: { type: Type.STRING, description: "Ex: cut, fondu, J-cut, L-cut" },
                note_monteur: { type: Type.STRING, description: "Explication de ce choix" }
              },
              required: ["clip_id", "debut", "fin"]
            }
          },
          rythme_global: { type: Type.STRING, description: "Ex: dynamique, contemplatif, narratif" },
          suggestions_musique: { type: Type.STRING },
          questions_au_realisateur: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING } 
          }
        },
        required: ["intention_comprise", "timeline", "rythme_global", "suggestions_musique", "questions_au_realisateur"]
      };

      const userMessage = `
Intention du réalisateur : "${intention}"
Intention globale du projet : "${currentIntentConfig}"

Médiathèque (Clips disponibles) :
${JSON.stringify(clips, null, 2)}

Timeline actuelle :
${JSON.stringify(timeline, null, 2)}

Génère une proposition de montage.
`;

      const ai = getAI();
      const response = await ai.models.generateContent({
        model: "gemini-2.5-pro",
        contents: userMessage,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        }
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error) {
      console.error("AI Editor Error:", error);
      res.status(500).json({ error: "Le monteur a rencontré un problème." });
    }
  });

  app.post("/api/editor/subtitles", async (req, res) => {
    try {
      const { clipName, duration } = req.body;

      const systemPrompt = `Tu es un spécialiste de la transcription et du sous-titrage vidéo de niveau cinéma.
Ton but est de générer des paroles de chanson, des voix-off ou des dialogues réalistes en français correspondant parfaitement au nom du fichier média et à sa durée.

RÈGLES DE SOUS-TITRAGE :
- Tous les textes doivent être en français, bien rédigés et expressifs.
- Chaque segment de sous-titre doit durer entre 1.5 et 4 secondes maximum.
- Les temps de début (start) et de fin (end) de chaque segment doivent être croissants, ordonnés, sans aucun chevauchement.
- Le premier sous-titre doit commencer vers 0.5s ou 1s.
- Le dernier sous-titre doit se terminer impérativement avant la durée totale du fichier (${duration} secondes).
- Les ID des segments doivent être des chaînes uniques (par exemple "sub_1", "sub_2", etc.).
- Ne génère pas de sous-titre vide ou trop long.`;

      const responseSchema: Schema = {
        type: Type.OBJECT,
        properties: {
          subtitles: {
            type: Type.ARRAY,
            description: "Liste des segments de sous-titres générés",
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                start: { type: Type.NUMBER, description: "Temps de début en secondes" },
                end: { type: Type.NUMBER, description: "Temps de fin en secondes" },
                text: { type: Type.STRING, description: "Texte du sous-titre parlé ou chanté" }
              },
              required: ["id", "start", "end", "text"]
            }
          }
        },
        required: ["subtitles"]
      };

      const userMessage = `Génère des sous-titres/paroles originaux pour le rush média : "${clipName}".
Durée totale du média : ${duration} secondes.
Crée des répliques ou des paroles de chanson magnifiques, poétiques ou descriptives adaptées à ce titre de fichier.`;

      const ai = getAI();
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: userMessage,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        }
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error) {
      console.error("AI Subtitles Error:", error);
      res.status(500).json({ error: "L'analyse des paroles a échoué." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
