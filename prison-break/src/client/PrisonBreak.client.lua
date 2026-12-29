-- Prison Break HUD (LocalScript in StarterPlayerScripts, or open via Rojo).
-- Builds the whole GUI in code: objective banner, coin/timer pills,
-- toast messages, and the escape celebration popup.

local Players = game:GetService("Players")
local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")

local gui = Instance.new("ScreenGui")
gui.Name = "PrisonBreakGui"
gui.ResetOnSpawn = false
gui.Parent = playerGui

local function makeLabel(parent, size, pos, text, textSize, color, anchor)
    local label = Instance.new("TextLabel")
    label.Size = size
    label.Position = pos
    label.AnchorPoint = anchor or Vector2.new(0, 0)
    label.BackgroundTransparency = 1
    label.Text = text
    label.Font = Enum.Font.FredokaOne
    label.TextSize = textSize
    label.TextColor3 = color or Color3.fromRGB(255, 255, 255)
    label.TextStrokeTransparency = 0.25
    label.Parent = parent
    return label
end

-- Top objective banner
local topBar = Instance.new("Frame")
topBar.Size = UDim2.new(1, 0, 0, 96)
topBar.BackgroundTransparency = 1
topBar.Parent = gui

local banner = Instance.new("Frame")
banner.Size = UDim2.new(0.72, 0, 0, 52)
banner.Position = UDim2.new(0.5, 0, 0, 10)
banner.AnchorPoint = Vector2.new(0.5, 0)
banner.BackgroundColor3 = Color3.fromRGB(15, 23, 42)
banner.BackgroundTransparency = 0.25
banner.Parent = topBar
local bannerCorner = Instance.new("UICorner"); bannerCorner.CornerRadius = UDim.new(0, 16); bannerCorner.Parent = banner

local objectiveLabel = makeLabel(banner, UDim2.new(0.94, 0, 1, 0), UDim2.new(0.5, 0, 0.5, 0),
    "Find the green button to open your cell door!", 21, Color3.fromRGB(253, 224, 71), Vector2.new(0.5, 0.5))
objectiveLabel.TextWrapped = true

local function setObjective(text)
    if text and text ~= "" then objectiveLabel.Text = text end
end
setObjective(player:GetAttribute("Objective"))
player:GetAttributeChangedSignal("Objective"):Connect(function()
    setObjective(player:GetAttribute("Objective"))
end)

-- Coins + timer pills (top corners)
local function makePill(xScale, anchorX)
    local pill = Instance.new("Frame")
    pill.Size = UDim2.new(0, 150, 0, 38)
    pill.Position = UDim2.new(xScale, 0, 0, 70)
    pill.AnchorPoint = Vector2.new(anchorX, 0)
    pill.BackgroundColor3 = Color3.fromRGB(15, 23, 42)
    pill.BackgroundTransparency = 0.25
    pill.Parent = gui
    local corner = Instance.new("UICorner"); corner.CornerRadius = UDim.new(0, 19); corner.Parent = pill
    return pill
end

local coinPill = makePill(0.02, 0)
local coinLabel = makeLabel(coinPill, UDim2.new(1, 0, 1, 0), UDim2.new(0.5, 0, 0.5, 0),
    "Coins: 0", 19, Color3.fromRGB(250, 204, 21), Vector2.new(0.5, 0.5))

local timePill = makePill(0.98, 1)
local timeLabel = makeLabel(timePill, UDim2.new(1, 0, 1, 0), UDim2.new(0.5, 0, 0.5, 0),
    "Time: 0:00", 19, Color3.fromRGB(255, 255, 255), Vector2.new(0.5, 0.5))

local leaderstats = player:WaitForChild("leaderstats")
local coinsStat = leaderstats:WaitForChild("Coins")
local function refreshCoins()
    coinLabel.Text = "Coins: " .. tostring(coinsStat.Value)
end
refreshCoins()
coinsStat:GetPropertyChangedSignal("Value"):Connect(refreshCoins)

-- Stopwatch (client-side, starts on load)
local startClock = os.clock()
task.spawn(function()
    while gui.Parent do
        local elapsed = math.floor(os.clock() - startClock)
        local mins = math.floor(elapsed / 60)
        local secs = elapsed % 60
        timeLabel.Text = string.format("Time: %d:%02d", mins, secs)
        task.wait(0.25)
    end
end)

-- Toast messages (server sets Message + MessageAt attributes)
local toast = Instance.new("Frame")
toast.Size = UDim2.new(0, 460, 0, 58)
toast.Position = UDim2.new(0.5, 0, 0.78, 0)
toast.AnchorPoint = Vector2.new(0.5, 0.5)
toast.BackgroundColor3 = Color3.fromRGB(15, 23, 42)
toast.BackgroundTransparency = 0.15
toast.Visible = false
toast.Parent = gui
local toastCorner = Instance.new("UICorner"); toastCorner.CornerRadius = UDim.new(0, 16); toastCorner.Parent = toast
local toastLabel = makeLabel(toast, UDim2.new(0.94, 0, 1, 0), UDim2.new(0.5, 0, 0.5, 0), "", 24,
    Color3.fromRGB(255, 255, 255), Vector2.new(0.5, 0.5))
toastLabel.TextWrapped = true

local lastShownAt = -1
local function showToast(text)
    if not text or text == "" then return end
    toastLabel.Text = text
    toast.Visible = true
    task.delay(2.2, function()
        if toastLabel.Text == text then toast.Visible = false end
    end)
end
player:GetAttributeChangedSignal("Message"):Connect(function()
    local at = player:GetAttribute("MessageAt") or 0
    if at > lastShownAt then
        lastShownAt = at
        showToast(player:GetAttribute("Message"))
    end
end)
if player:GetAttribute("Message") then showToast(player:GetAttribute("Message")) end

-- Escape celebration popup
local winFrame = Instance.new("Frame")
winFrame.Size = UDim2.new(0, 520, 0, 230)
winFrame.Position = UDim2.new(0.5, 0, 0.42, 0)
winFrame.AnchorPoint = Vector2.new(0.5, 0.5)
winFrame.BackgroundColor3 = Color3.fromRGB(22, 163, 74)
winFrame.BorderSizePixel = 0
winFrame.Visible = false
winFrame.Parent = gui
local winCorner = Instance.new("UICorner"); winCorner.CornerRadius = UDim.new(0, 24); winCorner.Parent = winFrame
makeLabel(winFrame, UDim2.new(1, -20, 0, 70), UDim2.new(0.5, 0, 0, 18), "YOU ESCAPED!", 44,
    Color3.fromRGB(255, 255, 255), Vector2.new(0.5, 0))
makeLabel(winFrame, UDim2.new(1, -30, 0, 60), UDim2.new(0.5, 0, 0, 95),
    "Prison break champion! Press E at the Freedom Pad to play again.", 20,
    Color3.fromRGB(220, 252, 231), Vector2.new(0.5, 0))

local lastWinShown = -1
local function checkWin()
    if player:GetAttribute("HasWon") then
        local at = player:GetAttribute("WinAt") or 0
        if at > lastWinShown then
            lastWinShown = at
            winFrame.Visible = true
            task.delay(5, function() winFrame.Visible = false end)
        end
    end
end
checkWin()
player:GetAttributeChangedSignal("HasWon"):Connect(checkWin)
player:GetAttributeChangedSignal("WinAt"):Connect(checkWin)
