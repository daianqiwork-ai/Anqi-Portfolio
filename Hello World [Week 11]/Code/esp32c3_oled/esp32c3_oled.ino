/*
  Physical Computing
  Displays text on the 0.42" built-in OLED screen.
*/

// ====== Reference Libraries ======
#include <Arduino.h>
#include <U8g2lib.h>
#include <Wire.h>

// ====== Set OLED Pins ======
#define SDA_PIN 5
#define SCL_PIN 6

U8G2_SSD1306_72X40_ER_F_HW_I2C u8g2(U8G2_R0, U8X8_PIN_NONE);

void setup(void) {
  Wire.begin(SDA_PIN, SCL_PIN);
  u8g2.begin();
}

void loop(void) {
  u8g2.clearBuffer();        
  // Times New Roman Bold, Size 8 -> U8g2 Font Library  
  u8g2.setFont(u8g2_font_ncenB08_tr); 
  u8g2.drawStr(5,30,"I'm here!");  // Position X, Y, "Text"
  u8g2.drawStr(5,40,"Me too!");  // Position X, Y, "Text"
  // transfer internal memory to the display
  u8g2.sendBuffer();                  
  delay(1000);  
}