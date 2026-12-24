// Olay sayfalarındaki betik eylemlerinin kullandığı adlar.
// gameE olay sayfası: "Yerleşim başladığında → Oyun.goster(runtime);"
import * as Oyun from "./main.js";


const scriptsInEvents = {

	async Gamee_Event1_Act1(runtime, localVars)
	{
		Oyun.goster(runtime);
	}
};

globalThis.C3.JavaScriptInEvents = scriptsInEvents;
