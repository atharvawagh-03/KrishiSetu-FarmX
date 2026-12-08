const STORAGE_KEY = 'krishisetu_farmx_state_v1';

export const CROP_DEFINITIONS = {
  wheat: { name: 'Wheat', emoji: '🌾', cost: 20, reward: 40, growthTime: 30, waterCost: 5, xpReward: 10, idealSeasons: ['winter', 'spring'], season: 'winter', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  tomato: { name: 'Tomato', emoji: '🍅', cost: 50, reward: 95, growthTime: 60, waterCost: 8, xpReward: 20, idealSeasons: ['spring', 'summer'], season: 'summer', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  corn: { name: 'Corn', emoji: '🌽', cost: 80, reward: 160, growthTime: 120, waterCost: 10, xpReward: 35, idealSeasons: ['monsoon', 'summer'], season: 'monsoon', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  strawberry: { name: 'Strawberry', emoji: '🍓', cost: 120, reward: 280, growthTime: 180, waterCost: 12, xpReward: 60, idealSeasons: ['winter', 'spring'], season: 'spring', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  sunflower: { name: 'Sunflower', emoji: '🌻', cost: 100, reward: 220, growthTime: 150, waterCost: 9, xpReward: 45, idealSeasons: ['summer', 'monsoon'], season: 'summer', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  rice: { name: 'Rice', emoji: '🌾', cost: 60, reward: 130, growthTime: 110, waterCost: 14, xpReward: 28, idealSeasons: ['monsoon', 'spring'], season: 'monsoon', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  potato: { name: 'Potato', emoji: '🥔', cost: 70, reward: 150, growthTime: 130, waterCost: 11, xpReward: 32, idealSeasons: ['winter', 'spring'], season: 'winter', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  spinach: { name: 'Spinach', emoji: '🌿', cost: 45, reward: 90, growthTime: 70, waterCost: 7, xpReward: 18, idealSeasons: ['winter', 'spring'], season: 'spring', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  chili: { name: 'Chili', emoji: '🌶️', cost: 90, reward: 200, growthTime: 140, waterCost: 10, xpReward: 40, idealSeasons: ['summer', 'monsoon'], season: 'summer', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  cotton: { name: 'Cotton', emoji: '🧵', cost: 110, reward: 250, growthTime: 170, waterCost: 12, xpReward: 50, idealSeasons: ['summer', 'monsoon'], season: 'monsoon', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
  sugarcane: { name: 'Sugarcane', emoji: '🎋', cost: 130, reward: 320, growthTime: 200, waterCost: 15, xpReward: 70, idealSeasons: ['monsoon', 'summer'], season: 'monsoon', growthStages: ['Seedling', 'Growing', 'Mature', 'Ready'] },
};

function getCurrentSeason() {
  const month = new Date().getMonth();
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 6) return 'summer';
  if (month >= 7 && month <= 9) return 'monsoon';
  return 'winter';
}

function createInitialState() {
  return {
    user: {
      coins: 500,
      level: 1,
      experience: 0,
      waterLevel: 100,
      totalHarvests: 0,
      totalEarnings: 0,
    },
    plots: Array.from({ length: 9 }, (_, i) => ({
      plotIndex: i,
      state: 'empty',
      cropType: null,
      plantedAt: null,
      readyAt: null,
    })),
    logs: [],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = createInitialState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
      return init;
    }
    return JSON.parse(raw);
  } catch {
    return createInitialState();
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function syncPlot(plot) {
  if (plot.state === 'growing' && plot.readyAt) {
    const now = Date.now();
    const planted = new Date(plot.plantedAt).getTime();
    const ready = new Date(plot.readyAt).getTime();
    if (now >= ready) {
      return {
        ...plot,
        state: 'ready',
        progress: 100,
        secondsRemaining: 0,
        cropInfo: plot.cropType ? CROP_DEFINITIONS[plot.cropType] : null,
      };
    }
    const progress = Math.min(99, Math.floor(((now - planted) / Math.max(1, ready - planted)) * 100));
    const secondsRemaining = Math.max(0, Math.floor((ready - now) / 1000));
    return {
      ...plot,
      progress,
      secondsRemaining,
      cropInfo: plot.cropType ? CROP_DEFINITIONS[plot.cropType] : null,
    };
  }
  return {
    ...plot,
    progress: plot.state === 'ready' ? 100 : 0,
    secondsRemaining: 0,
    cropInfo: plot.cropType ? CROP_DEFINITIONS[plot.cropType] : null,
  };
}

export const localFarmService = {
  getFarm() {
    const state = loadState();
    state.plots = state.plots.map(syncPlot);
    saveState(state);
    return {
      success: true,
      user: state.user,
      plots: state.plots,
      crops: CROP_DEFINITIONS,
    };
  },

  plantCrop(plotIndex, cropType) {
    const crop = CROP_DEFINITIONS[cropType];
    if (!crop) throw new Error('Invalid crop type');
    const state = loadState();
    state.plots = state.plots.map(syncPlot);
    const plot = state.plots[plotIndex];
    if (!plot) throw new Error('Plot not found');
    if (plot.state !== 'empty' && plot.state !== 'harvested') throw new Error('Plot is already occupied');
    if (state.user.coins < crop.cost) throw new Error('Not enough coins to plant this crop');
    if (state.user.waterLevel < crop.waterCost) throw new Error('Not enough water. Please refill first.');

    const season = getCurrentSeason();
    const seasonBoost = crop.idealSeasons?.includes(season) ? 1.2 : 0.85;
    const adjustedGrowthTime = Math.max(15, Math.round(crop.growthTime * (seasonBoost > 1 ? 0.85 : 1.2)));

    state.user.coins -= crop.cost;
    state.user.waterLevel = Math.max(0, state.user.waterLevel - crop.waterCost);

    const now = new Date();
    const readyAt = new Date(now.getTime() + adjustedGrowthTime * 1000);
    const updatedPlot = syncPlot({
      plotIndex,
      state: 'growing',
      cropType,
      plantedAt: now.toISOString(),
      readyAt: readyAt.toISOString(),
    });
    state.plots[plotIndex] = updatedPlot;
    saveState(state);

    return {
      success: true,
      message: `🌱 ${crop.name} planted successfully!`,
      plot: updatedPlot,
      user: { coins: state.user.coins, waterLevel: state.user.waterLevel },
    };
  },

  harvestCrop(plotIndex) {
    const state = loadState();
    state.plots = state.plots.map(syncPlot);
    const plot = state.plots[plotIndex];
    if (!plot) throw new Error('Plot not found');
    if (plot.state !== 'ready') throw new Error('Crop is not ready to harvest yet');

    const crop = CROP_DEFINITIONS[plot.cropType];
    const season = getCurrentSeason();
    const seasonBoost = crop.idealSeasons?.includes(season) ? 1.2 : 0.9;
    const levelBonus = 1 + (state.user.level - 1) * 0.02;
    const coinsEarned = Math.max(10, Math.floor(crop.reward * levelBonus * seasonBoost));
    const xpEarned = crop.xpReward;

    state.user.coins += coinsEarned;
    state.user.experience += xpEarned;
    state.user.totalHarvests += 1;
    state.user.totalEarnings += coinsEarned;

    const xpNeeded = state.user.level * 100;
    if (state.user.experience >= xpNeeded) {
      state.user.level += 1;
      state.user.experience -= xpNeeded;
    }

    state.logs.unshift({
      _id: `${Date.now()}_${plotIndex}`,
      cropType: plot.cropType,
      cropEmoji: crop.emoji,
      plotIndex,
      coinsEarned,
      xpEarned,
      harvestedAt: new Date().toISOString(),
    });
    if (state.logs.length > 50) state.logs.length = 50;

    const emptyPlot = {
      plotIndex,
      state: 'empty',
      cropType: null,
      plantedAt: null,
      readyAt: null,
      progress: 0,
      secondsRemaining: 0,
      cropInfo: null,
    };
    state.plots[plotIndex] = emptyPlot;
    saveState(state);

    return {
      success: true,
      message: `🎉 Harvested ${crop.name}! Earned ${coinsEarned} coins!`,
      coinsEarned,
      xpEarned,
      user: { ...state.user },
      plot: emptyPlot,
    };
  },

  waterFarm() {
    const state = loadState();
    state.user.waterLevel = 100;
    saveState(state);
    return {
      success: true,
      message: '💧 Water refilled to 100%!',
      waterLevel: 100,
    };
  },

  getStats() {
    const state = loadState();
    const byTypeMap = new Map();
    const dailyMap = new Map();

    for (const log of state.logs) {
      const prev = byTypeMap.get(log.cropType) || { _id: log.cropType, total: 0, count: 0 };
      prev.total += log.coinsEarned;
      prev.count += 1;
      byTypeMap.set(log.cropType, prev);

      const dayKey = log.harvestedAt.slice(0, 10);
      const dPrev = dailyMap.get(dayKey) || { _id: dayKey, earnings: 0, harvests: 0 };
      dPrev.earnings += log.coinsEarned;
      dPrev.harvests += 1;
      dailyMap.set(dayKey, dPrev);
    }

    return {
      success: true,
      user: state.user,
      recentHarvests: state.logs.slice(0, 20),
      byType: Array.from(byTypeMap.values()),
      daily: Array.from(dailyMap.values()).sort((a, b) => a._id.localeCompare(b._id)),
    };
  },

  getAdvisor() {
    const state = loadState();
    state.plots = state.plots.map(syncPlot);
    const emptyPlots = state.plots.filter((p) => p.state === 'empty' || p.state === 'harvested').length;
    const readyPlots = state.plots.filter((p) => p.state === 'ready').length;
    const growingPlots = state.plots.filter((p) => p.state === 'growing').length;

    const season = getCurrentSeason();
    const affordableIdeal = Object.entries(CROP_DEFINITIONS)
      .filter(([, c]) => c.cost <= state.user.coins && c.idealSeasons?.includes(season))
      .sort((a, b) => (b[1].reward - b[1].cost) - (a[1].reward - a[1].cost));
    const bestCrop = affordableIdeal[0]?.[1] || CROP_DEFINITIONS.wheat;

    const aiRecommendation = {
      model: 'Seasonal Yield Optimizer (Client Edge)',
      recommended_crop: bestCrop.name,
      expected_profit: bestCrop.reward - bestCrop.cost,
      confidence: 0.91,
    };

    const advice = [];
    if (readyPlots > 0) {
      advice.push({ type: 'harvest', icon: '🎉', message: `You have ${readyPlots} crop${readyPlots > 1 ? 's' : ''} ready to harvest! Don't wait too long!` });
    }
    if (state.user.waterLevel < 30) {
      advice.push({ type: 'water', icon: '💧', message: `Your water level is at ${state.user.waterLevel}%. Consider refilling soon!` });
    }
    if (emptyPlots > 0 && state.user.coins >= 20) {
      advice.push({ type: 'plant', icon: '🌱', message: `You have ${emptyPlots} empty plot${emptyPlots > 1 ? 's' : ''}. AI recommends planting ${bestCrop.name} for ${season}!`, crop: bestCrop.name, expectedProfit: aiRecommendation.expected_profit });
    }
    if (growingPlots > 0) {
      advice.push({ type: 'growing', icon: '⏳', message: `${growingPlots} crop${growingPlots > 1 ? 's are' : ' is'} growing. Check back soon!` });
    }
    if (state.user.coins < 50) {
      advice.push({ type: 'economy', icon: '💰', message: `Coins are running low (${state.user.coins}). Try harvesting to earn more!` });
    }
    if (advice.length === 0) {
      advice.push({ type: 'idle', icon: '😊', message: 'Your farm looks great! Keep planting to level up faster.' });
    }

    return {
      success: true,
      advice,
      aiRecommendation,
      farmSummary: { emptyPlots, growingPlots, readyPlots },
    };
  },
};
