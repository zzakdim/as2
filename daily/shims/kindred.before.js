// noads: hints and trays are free here. The old day only stops the game from opening level 1 by itself.
Today.seed('kindred.save.v1', (d) => { d.noads = true; d.daily = Object.assign({ '2000-01-01': 0 }, d.daily); });
