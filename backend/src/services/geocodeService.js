const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

function criarErro(mensagem, status) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

function consultasDoEndereco(address) {
  const endereco = String(address ?? '').trim();
  const semNumero = endereco
    .replace(/,\s*\d+[a-zA-Z]?\b/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+-\s+/g, ', ')
    .replace(/,\s*,/g, ',')
    .replace(/,\s*([a-z]{2})$/i, ', $1, Brasil')
    .trim();

  const partes = semNumero
    .replace(/,\s*Brasil$/i, '')
    .split(',')
    .map((parte) => parte.trim())
    .filter(Boolean);
  const ruaECidade = partes.length >= 3
    ? `${partes[0]}, ${partes.at(-2)}, ${partes.at(-1)}`
    : semNumero;

  return [...new Set([endereco, semNumero, `${ruaECidade}, Brasil`])];
}

export async function getCoordinates(address) {
  const consultas = consultasDoEndereco(address);
  for (const [indice, consulta] of consultas.entries()) {
    if (indice > 0) await new Promise((resolve) => setTimeout(resolve, 1100));
    const params = new URLSearchParams({
      q: consulta,
      format: 'jsonv2',
      limit: '1',
      countrycodes: 'br',
    });

    let response;
    try {
      response = await fetch(`${NOMINATIM_URL}?${params}`, {
        headers: {
          'User-Agent': process.env.GEOCODER_USER_AGENT || 'LogiTrack/1.0 (projeto academico)',
          'Accept-Language': 'pt-BR',
        },
        signal: AbortSignal.timeout(10000),
      });
    } catch (error) {
      console.error('Falha ao consultar o Nominatim:', error);
      throw criarErro('Servico de geocodificacao indisponivel. Tente novamente.', 502);
    }

    if (!response.ok) {
      throw criarErro('O servico de geocodificacao retornou um erro.', 502);
    }

    let resultados;
    try {
      resultados = await response.json();
    } catch (error) {
      console.error('Resposta invalida do Nominatim:', error);
      throw criarErro('O servico de geocodificacao retornou uma resposta invalida. Tente novamente.', 502);
    }

    if (!Array.isArray(resultados) || resultados.length === 0) continue;

    const { lat, lon, display_name: displayName } = resultados[0];
    const latitude = Number.parseFloat(lat);
    const longitude = Number.parseFloat(lon);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw criarErro('O servico de geocodificacao retornou coordenadas invalidas.', 502);
    }

    return { latitude, longitude, displayName };
  }

  throw criarErro('Endereco nao encontrado. Confira a rua, o bairro e a cidade.', 404);
}
