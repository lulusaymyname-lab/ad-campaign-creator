import fetch from 'node-fetch';

export default async function handler(request, response) {
    if (request.method !== 'POST') {
        return response.status(405).json({ error: 'Method Not Allowed' });
    }

    try {
        const { productName, platforms, imageData, imageType } = request.body;
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return response.status(500).json({ error: 'Server-side API key is not configured.' });
        }

        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

        const basePrompt = `Create a social media campaign for the following platforms: ${platforms.join(', ')}. For each platform, provide a "headline", "ad_copy", "visual_concept", and "call_to_action". Focus on highlighting the scientific and botanical benefits of the product. Format as a single JSON array of objects. Each object in the array should represent a platform and contain the keys "platform_name", "headline", "ad_copy", "visual_concept", and "call_to_action".`;
        
        const payload = {
            contents: [{ role: "user", parts: [] }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "ARRAY",
                    items: {
                        type: "OBJECT",
                        properties: {
                            "platform_name": { "type": "STRING" },
                            "headline": { "type": "STRING" },
                            "ad_copy": { "type": "STRING" },
                            "visual_concept": { "type": "STRING" },
                            "call_to_action": { "type": "STRING" }
                        },
                        required: ["platform_name", "headline", "ad_copy", "visual_concept", "call_to_action"]
                    }
                }
            }
        };
        
        let campaignPrompt;
        if (imageData) {
            campaignPrompt = `Based on the image of a ${productName}, ${basePrompt}`;
            payload.contents[0].parts.push({ text: campaignPrompt });
            payload.contents[0].parts.push({ inlineData: { mimeType: imageType, data: imageData } });
        } else {
            campaignPrompt = `Create a campaign for a product called "${productName}". ${basePrompt}`;
            payload.contents[0].parts.push({ text: campaignPrompt });
        }

        const geminiResponse = await fetch(apiUrl, { 
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' }, 
            body: JSON.stringify(payload) 
        });

        if (!geminiResponse.ok) {
            const errorText = await geminiResponse.text();
            throw new Error(`Campaign generation failed: ${geminiResponse.statusText} - ${errorText}`);
        }

        const result = await geminiResponse.json();
        const textResponse = result.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!textResponse) {
            throw new Error("Invalid response from API. Text content missing.");
        }

        response.status(200).json(JSON.parse(textResponse));
        
    } catch (error) {
        console.error('API Error:', error);
        response.status(500).json({ error: error.message });
    }
}
